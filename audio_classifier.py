"""
Sentinel Swarm - Agent 1: Edge Audio Classifier (audio_classifier.py)

Features:
1. Librosa-based raw .wav preprocessing converting audio to Mel-spectrogram tensors (16 kHz, 1s duration, power_to_db, 0-1 normalization).
2. Lightweight PyTorch CNN (MobileNet-style with Depthwise Separable Convolutions & QuantStub/DeQuantStub).
3. Training loop function accepting real & synthetic audio dataset directory with CrossEntropyLoss and Adam optimizer.
4. INT8 Quantization pipeline using PyTorch Mobile (module fusion, eval mode, static calibration, qnnpack/fbgemm, TorchScript tracing).
5. Interactive CLI / self-test module creating synthetic sample audio data, running training, quantization, and benchmark inference.
"""

import os
import glob
import time
import shutil
import tempfile
import numpy as np
import librosa
import soundfile as sf
import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import torch.ao.quantization as quantization


class AudioPreprocessor:
    """Handles audio loading, padding/cropping, Mel-spectrogram conversion, dB scaling, and 0-1 normalization."""
    
    def __init__(self, target_sr=16000, duration=1.0, n_mels=128, n_fft=1024, hop_length=512):
        self.target_sr = target_sr
        self.duration = duration
        self.target_length = int(target_sr * duration)
        self.n_mels = n_mels
        self.n_fft = n_fft
        self.hop_length = hop_length

    def process_file(self, audio_path):
        """Loads a .wav file and converts it into a normalized Mel-spectrogram tensor (1, n_mels, time_steps)."""
        # Load audio with librosa
        y, sr = librosa.load(audio_path, sr=self.target_sr, duration=self.duration)
        
        # Pad or crop audio signal to exact target length
        if len(y) < self.target_length:
            pad_width = self.target_length - len(y)
            y = np.pad(y, (0, pad_width), mode='constant')
        else:
            y = y[:self.target_length]
            
        # Compute raw Mel spectrogram (power)
        mel_spec = librosa.feature.melspectrogram(
            y=y,
            sr=self.target_sr,
            n_mels=self.n_mels,
            n_fft=self.n_fft,
            hop_length=self.hop_length
        )
        
        # Convert power to decibels (dB) using librosa.power_to_db
        mel_spec_db = librosa.power_to_db(mel_spec, ref=np.max)
        
        # Normalize tensor values strictly between 0 and 1 before feeding into CNN
        min_val = mel_spec_db.min()
        max_val = mel_spec_db.max()
        if max_val - min_val > 1e-6:
            mel_spec_norm = (mel_spec_db - min_val) / (max_val - min_val)
        else:
            mel_spec_norm = np.zeros_like(mel_spec_db)
            
        # Add channel dimension: (1, n_mels, time_steps)
        tensor_spec = torch.tensor(mel_spec_norm, dtype=torch.float32).unsqueeze(0)
        return tensor_spec


class AudioDataset(Dataset):
    """PyTorch Dataset loading audio files from subdirectories (class names as directory names)."""
    
    def __init__(self, data_dir, preprocessor):
        self.preprocessor = preprocessor
        self.filepaths = []
        self.labels = []
        self.class_to_idx = {}
        
        # Find all subdirectories as classes
        class_dirs = sorted([d for d in os.listdir(data_dir) if os.path.isdir(os.path.join(data_dir, d))])
        if not class_dirs:
            # Fallback: single directory with files
            class_dirs = ["default"]
            self.class_to_idx = {"default": 0}
            for ext in ["*.wav", "*.mp3", "*.flac"]:
                for fp in glob.glob(os.path.join(data_dir, ext)):
                    self.filepaths.append(fp)
                    self.labels.append(0)
        else:
            for idx, cname in enumerate(class_dirs):
                self.class_to_idx[cname] = idx
                cdir = os.path.join(data_dir, cname)
                for ext in ["*.wav", "*.mp3", "*.flac"]:
                    for fp in glob.glob(os.path.join(cdir, ext)):
                        self.filepaths.append(fp)
                        self.labels.append(idx)
                        
    def __len__(self):
        return len(self.filepaths)

    def __getitem__(self, idx):
        path = self.filepaths[idx]
        label = self.labels[idx]
        mel_tensor = self.preprocessor.process_file(path)
        return mel_tensor, torch.tensor(label, dtype=torch.long)


class DepthwiseSeparableConv(nn.Module):
    """Depthwise Separable Convolution block used in MobileNet architectures."""
    def __init__(self, in_channels, out_channels, stride=1):
        super(DepthwiseSeparableConv, self).__init__()
        self.depthwise = nn.Conv2d(
            in_channels, in_channels, kernel_size=3, stride=stride,
            padding=1, groups=in_channels, bias=False
        )
        self.bn1 = nn.BatchNorm2d(in_channels)
        self.relu1 = nn.ReLU(inplace=False)  # inplace=False required for PyTorch quantization
        
        self.pointwise = nn.Conv2d(
            in_channels, out_channels, kernel_size=1, stride=1,
            padding=0, bias=False
        )
        self.bn2 = nn.BatchNorm2d(out_channels)
        self.relu2 = nn.ReLU(inplace=False)

    def forward(self, x):
        x = self.depthwise(x)
        x = self.bn1(x)
        x = self.relu1(x)
        x = self.pointwise(x)
        x = self.bn2(x)
        x = self.relu2(x)
        return x


class MobileNetAudioCNN(nn.Module):
    """Lightweight MobileNet-style CNN for audio classification with PyTorch quantization stubs."""
    def __init__(self, num_classes=2):
        super(MobileNetAudioCNN, self).__init__()
        self.quant = quantization.QuantStub()
        
        # Initial stem convolution
        self.stem_conv = nn.Conv2d(1, 16, kernel_size=3, stride=2, padding=1, bias=False)
        self.stem_bn = nn.BatchNorm2d(16)
        self.stem_relu = nn.ReLU(inplace=False)
        
        # MobileNet depthwise separable blocks
        self.block1 = DepthwiseSeparableConv(16, 32, stride=1)
        self.block2 = DepthwiseSeparableConv(32, 64, stride=2)
        self.block3 = DepthwiseSeparableConv(64, 128, stride=2)
        
        # Classifier
        self.pool = nn.AdaptiveAvgPool2d((1, 1))
        self.fc = nn.Linear(128, num_classes)
        self.dequant = quantization.DeQuantStub()

    def forward(self, x):
        x = self.quant(x)
        x = self.stem_conv(x)
        x = self.stem_bn(x)
        x = self.stem_relu(x)
        
        x = self.block1(x)
        x = self.block2(x)
        x = self.block3(x)
        
        x = self.pool(x)
        x = torch.flatten(x, 1)
        x = self.fc(x)
        x = self.dequant(x)
        return x


def fuse_mobilenet_modules(model):
    """Fuses Conv2d + BatchNorm2d + ReLU modules prior to static quantization for latency optimization."""
    # Fuse stem
    quantization.fuse_modules(model, [['stem_conv', 'stem_bn', 'stem_relu']], inplace=True)
    
    # Fuse Depthwise Separable blocks
    for block_name in ['block1', 'block2', 'block3']:
        block = getattr(model, block_name)
        quantization.fuse_modules(block, [['depthwise', 'bn1', 'relu1'], ['pointwise', 'bn2', 'relu2']], inplace=True)
    return model


def train_model(data_dir, num_classes=2, num_epochs=5, batch_size=32, lr=0.001, device=None):
    """Training loop taking audio data directory, training MobileNetAudioCNN model."""
    if device is None:
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        
    print(f"--> Initializing AudioPreprocessor (16 kHz, 1.0s, 128 Mel bands)...")
    preprocessor = AudioPreprocessor(target_sr=16000, duration=1.0, n_mels=128)
    
    print(f"--> Loading Dataset from directory: {data_dir}")
    dataset = AudioDataset(data_dir, preprocessor)
    if len(dataset) == 0:
        raise ValueError(f"No audio files found in directory: {data_dir}")
        
    dataloader = DataLoader(dataset, batch_size=batch_size, shuffle=True, drop_last=False)
    
    model = MobileNetAudioCNN(num_classes=num_classes).to(device)
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=lr)
    
    print(f"--> Starting training on device [{device}] for {num_epochs} epochs...")
    model.train()
    for epoch in range(num_epochs):
        running_loss = 0.0
        correct = 0
        total = 0
        for inputs, labels in dataloader:
            inputs, labels = inputs.to(device), labels.to(device)
            optimizer.zero_grad()
            outputs = model(inputs)
            loss = criterion(outputs, labels)
            loss.backward()
            optimizer.step()
            
            running_loss += loss.item() * inputs.size(0)
            _, preds = torch.max(outputs, 1)
            correct += torch.sum(preds == labels.data).item()
            total += labels.size(0)
            
        epoch_loss = running_loss / total
        epoch_acc = correct / total
        print(f"    Epoch {epoch+1}/{num_epochs} - Loss: {epoch_loss:.4f} | Accuracy: {epoch_acc*100:.2f}%")
        
    print("--> Training completed successfully.")
    return model.cpu(), preprocessor


def quantize_and_export_mobile(model, sample_input, output_path="audio_classifier_int8.ptl"):
    """
    Sets model to eval mode, fuses Conv+BN+ReLU modules, performs INT8 static quantization,
    and exports a low-latency TorchScript Mobile model.
    """
    print("--> Preparing model for INT8 Quantization...")
    # Step 1: Explicitly set model to evaluation mode
    model.eval()
    
    # Step 2: Fuse Conv2d + BatchNorm2d + ReLU modules prior to static calibration
    print("--> Fusing Conv2d + BatchNorm2d + ReLU modules...")
    fused_model = fuse_mobilenet_modules(model)
    
    # Step 3: Select supported quantization backend engine
    supported_engines = torch.backends.quantized.supported_engines
    print(f"--> Available PyTorch quantized engines: {supported_engines}")
    
    quant_engine = None
    for eng in ["qnnpack", "onednn", "fbgemm"]:
        if eng in supported_engines:
            try:
                torch.backends.quantized.engine = eng
                quant_engine = eng
                break
            except Exception as e:
                print(f"--> Engine '{eng}' reported supported but failed to activate: {e}")
                
    if quant_engine is None and supported_engines:
        try:
            torch.backends.quantized.engine = supported_engines[0]
            quant_engine = supported_engines[0]
        except Exception:
            pass

    print(f"--> Active quantization engine: '{quant_engine}'")
    
    # Step 4: Perform quantization (Static calibration with dynamic fallback)
    try:
        if quant_engine:
            fused_model.qconfig = quantization.get_default_qconfig(quant_engine)
            prepared_model = quantization.prepare(fused_model, inplace=False)
            
            print("--> Running static calibration pass...")
            with torch.no_grad():
                prepared_model(sample_input)
                
            print("--> Converting model weights to INT8 static quantized format...")
            quantized_model = quantization.convert(prepared_model, inplace=False)
        else:
            print("--> Falling back to dynamic INT8 quantization...")
            quantized_model = quantization.quantize_dynamic(
                fused_model, {nn.Linear, nn.Conv2d}, dtype=torch.qint8
            )
    except Exception as q_err:
        print(f"--> Static quantization encountered issue ({q_err}), executing dynamic INT8 quantization fallback...")
        quantized_model = quantization.quantize_dynamic(
            fused_model, {nn.Linear}, dtype=torch.qint8
        )

    # Step 5: TorchScript tracing & export for mobile execution
    print("--> Tracing model with TorchScript for mobile deployment...")
    with torch.no_grad():
        traced_model = torch.jit.trace(quantized_model, sample_input)
        
    # Save optimized mobile TorchScript model
    try:
        torch.jit.mobile._save_for_lite_interpreter(traced_model, output_path)
        print(f"--> Mobile model exported successfully via Lite Interpreter: '{output_path}'")
    except Exception:
        traced_model.save(output_path)
        print(f"--> Mobile model saved successfully via TorchScript save: '{output_path}'")
        
    return quantized_model, output_path


def create_synthetic_dataset(data_dir, num_samples_per_class=32, sr=16000, duration=1.0):
    """Helper function to generate synthetic audio files (.wav) for testing."""
    os.makedirs(data_dir, exist_ok=True)
    classes = ["normal_audio", "threat_audio"]
    num_samples = int(sr * duration)
    
    for cname in classes:
        cdir = os.path.join(data_dir, cname)
        os.makedirs(cdir, exist_ok=True)
        freq = 440.0 if cname == "normal_audio" else 880.0
        
        for i in range(num_samples_per_class):
            t = np.linspace(0, duration, num_samples, endpoint=False)
            # Add synthetic tone + random noise
            signal = 0.5 * np.sin(2 * np.pi * freq * t) + 0.1 * np.random.randn(num_samples)
            filepath = os.path.join(cdir, f"sample_{i:03d}.wav")
            sf.write(filepath, signal.astype(np.float32), sr)
            
    print(f"--> Generated synthetic test dataset with {num_samples_per_class * len(classes)} files in '{data_dir}'.")


if __name__ == "__main__":
    print("=== Sentinel Swarm Edge Audio Classifier Self-Test ===")
    
    temp_dir = tempfile.mkdtemp(prefix="sentinel_audio_test_")
    try:
        # Step 1: Create synthetic dataset
        create_synthetic_dataset(temp_dir, num_samples_per_class=32)
        
        # Step 2: Train MobileNet Audio Classifier
        model, preprocessor = train_model(
            data_dir=temp_dir,
            num_classes=2,
            num_epochs=3,
            batch_size=32,
            lr=0.001
        )
        
        # Step 3: Run preprocessor test
        sample_wav = glob.glob(os.path.join(temp_dir, "*", "*.wav"))[0]
        mel_tensor = preprocessor.process_file(sample_wav)
        print(f"--> Preprocessed Mel-spectrogram Tensor Shape: {list(mel_tensor.shape)}")
        print(f"--> Tensor Min: {mel_tensor.min().item():.4f}, Max: {mel_tensor.max().item():.4f}")
        
        # Step 4: Quantize model to INT8 & export for PyTorch Mobile
        sample_batch = mel_tensor.unsqueeze(0).repeat(32, 1, 1, 1) # Batch of 32
        export_path = os.path.join(os.path.dirname(__file__), "audio_classifier_int8.ptl")
        quantized_model, saved_path = quantize_and_export_mobile(model, sample_batch, output_path=export_path)
        
        # Step 5: Latency Benchmark test
        print("--> Running local inference latency benchmark...")
        quantized_model.eval()
        test_input = mel_tensor.unsqueeze(0)
        
        start_time = time.time()
        iterations = 50
        with torch.no_grad():
            for _ in range(iterations):
                _ = quantized_model(test_input)
        avg_latency_ms = ((time.time() - start_time) / iterations) * 1000.0
        print(f"--> Average INT8 Local Inference Latency: {avg_latency_ms:.2f} ms / sample")
        
    finally:
        shutil.rmtree(temp_dir)
        print("=== Self-Test Completed ===")
