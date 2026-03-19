"""
BadmintonVision Shot Classifier Training Script (Section 4)
=========================================================
Architecture: Bidirectional LSTM for Temporal Sequence Classification.
Input: 20-frame trajectory and pose sequence.
Output: Shot type classification (Smash, Drop, etc.)
"""

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import numpy as np
import os
import wandb
from dotenv import load_dotenv

load_dotenv()

# --- Model Architecture ---

class ShotBiLSTM(nn.Module):
    """
    Production temporal classifier for badminton shots.
    Expects input shape: (Batch, Sequence=20, Features=12)
    """
    def __init__(self, input_dim=12, hidden_dim=128, num_classes=7):
        super(ShotBiLSTM, self).__init__()
        self.lstm = nn.LSTM(input_dim, hidden_dim, num_layers=2, 
                            batch_first=True, bidirectional=True, dropout=0.3)
        self.fc = nn.Sequential(
            nn.Linear(hidden_dim * 2, 64),
            nn.ReLU(),
            nn.Dropout(0.2),
            nn.Linear(64, num_classes)
        )

    def forward(self, x):
        # Bi-LSTM returns (batch, seq, hidden*2)
        lstm_out, _ = self.lstm(x)
        # We only care about the final state of the sequence
        last_hidden = lstm_out[:, -1, :]
        return self.fc(last_hidden)

# --- Dataset Class ---

class BadmintonShotDataset(Dataset):
    """
    Custom dataset for loading temporal shuttlecock/player features.
    """
    def __init__(self, data_path):
        # Expects .npy files with shapes: (N_Samples, 20, 12)
        if os.path.exists(data_path):
            self.features = np.load(os.path.join(data_path, "features.npy"))
            self.labels = np.load(os.path.join(data_path, "labels.npy"))
        else:
            # Synthetic data generation for blueprint demonstration
            self.features = np.random.randn(100, 20, 12)
            self.labels = np.random.randint(0, 7, 100)

    def __len__(self):
        return len(self.features)

    def __getitem__(self, idx):
        return torch.tensor(self.features[idx], dtype=torch.float32), \
               torch.tensor(self.labels[idx], dtype=torch.long)

# --- Training Loop ---

def train_model():
    # 1. Hyperparameters
    EPOCHS = 50
    BATCH_SIZE = 32
    LR = 0.001
    DEVICE = 'cuda' if torch.cuda.is_available() else 'cpu'

    # 2. Setup
    wandb.init(
        project="badminton-vision-shots",
        config={
            "learning_rate": LR,
            "architecture": "Bi-LSTM",
            "dataset": "Badminton-v3",
            "epochs": EPOCHS,
        }
    )

    model = ShotBiLSTM().to(DEVICE)
    dataset = BadmintonShotDataset("data/processed")
    loader = DataLoader(dataset, batch_size=BATCH_SIZE, shuffle=True)
    
    criterion = nn.CrossEntropyLoss()
    optimizer = optim.Adam(model.parameters(), lr=LR)

    print(f"Starting training on {DEVICE}...")

    for epoch in range(EPOCHS):
        model.train()
        total_loss = 0
        for batch_idx, (data, targets) in enumerate(loader):
            data, targets = data.to(DEVICE), targets.to(DEVICE)
            
            # Forward
            outputs = model(data)
            loss = criterion(outputs, targets)
            
            # Backward
            optimizer.zero_grad()
            loss.backward()
            optimizer.step()
            
            total_loss += loss.item()

        avg_loss = total_loss / len(loader)
        wandb.log({"epoch": epoch, "loss": avg_loss})

        if (epoch + 1) % 5 == 0:
            print(f"Epoch [{epoch+1}/{EPOCHS}], Loss: {avg_loss:.4f}")

    # 3. Save Logic
    torch.save(model.state_dict(), "models/shot_classifier_v3.pt")
    print("Model saved to models/shot_classifier_v3.pt")
    wandb.finish()

if __name__ == "__main__":
    train_model()
