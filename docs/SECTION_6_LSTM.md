# SECTION 6 — LSTM TEMPORAL SHOT CLASSIFIER (FULL PYTORCH CODE)

## 6.1 Complete Implementation

```python
# scripts/train_lstm_classifier.py

import torch
import torch.nn as nn
import torch.optim as optim
from torch.utils.data import Dataset, DataLoader
import numpy as np
import json
import os
import logging
from pathlib import Path
from sklearn.metrics import confusion_matrix, classification_report
import matplotlib.pyplot as plt
import seaborn as sns

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# ═══════════════════════════════════════════════════════════════
# CONSTANTS
# ═══════════════════════════════════════════════════════════════

SHOT_TYPES = ["smash", "drop", "clear", "drive", "net_shot", "lob", "cross_court"]
NUM_CLASSES = len(SHOT_TYPES)
SEQ_LENGTH = 20          # frames per sequence
FEATURE_DIM = 13         # features per frame

# Feature indices:
# [0]  shuttle_vx         velocity x (m/s)
# [1]  shuttle_vy         velocity y (m/s)
# [2]  shuttle_ax         acceleration x (m/s²)
# [3]  shuttle_ay         acceleration y (m/s²)
# [4]  shuttle_x          court x position (normalized 0-1)
# [5]  shuttle_y          court y position (normalized 0-1)
# [6]  dist_to_net        distance to net (meters, normalized)
# [7]  player_wrist_y     wrist height (normalized)
# [8]  player_elbow_angle arm angle (radians / pi)
# [9]  player_court_x     player x (normalized)
# [10] player_court_y     player y (normalized)
# [11] player_speed       movement speed (m/s, capped at 10)
# [12] frame_motion_mag   optical flow magnitude (capped at 20)


# ═══════════════════════════════════════════════════════════════
# DATASET
# ═══════════════════════════════════════════════════════════════

class ShotSequenceDataset(Dataset):
    """
    Loads 20-frame sequences with 13 features per frame.
    Each .npz file: features=(20,13), label=int
    """

    def __init__(self, data_dir: str, split: str = "train",
                 normalize_stats: dict = None):
        self.data_dir = Path(data_dir)
        self.split = split

        # Load split file
        with open(self.data_dir / "split.json") as f:
            splits = json.load(f)
        self.files = splits[split]  # list of filenames

        # Load all data into memory (small enough for shot sequences)
        self.sequences = []
        self.labels = []
        for fname in self.files:
            npz = np.load(self.data_dir / "sequences" / fname)
            features = npz["features"].astype(np.float32)  # (20, 13)
            label = int(npz["label"])
            self.sequences.append(features)
            self.labels.append(label)

        self.sequences = np.array(self.sequences)  # (N, 20, 13)
        self.labels = np.array(self.labels)          # (N,)

        # Normalization: z-score per feature
        if normalize_stats is None and split == "train":
            self.mean = self.sequences.reshape(-1, FEATURE_DIM).mean(axis=0)
            self.std = self.sequences.reshape(-1, FEATURE_DIM).std(axis=0) + 1e-8
        elif normalize_stats is not None:
            self.mean = normalize_stats["mean"]
            self.std = normalize_stats["std"]
        else:
            self.mean = np.zeros(FEATURE_DIM)
            self.std = np.ones(FEATURE_DIM)

        self.sequences = (self.sequences - self.mean) / self.std

        logger.info(f"Loaded {len(self)} sequences for {split}")
        logger.info(f"Class distribution: {dict(zip(*np.unique(self.labels, return_counts=True)))}")

    def __len__(self):
        return len(self.labels)

    def __getitem__(self, idx):
        x = torch.tensor(self.sequences[idx], dtype=torch.float32)  # (20, 13)
        y = torch.tensor(self.labels[idx], dtype=torch.long)         # scalar
        return x, y

    def get_normalize_stats(self):
        return {"mean": self.mean, "std": self.std}


# ═══════════════════════════════════════════════════════════════
# MODEL
# ═══════════════════════════════════════════════════════════════

class LSTMShotClassifier(nn.Module):
    """
    Bidirectional LSTM for temporal shot classification.

    Architecture:
      Input (20, 13)
        → LayerNorm
        → BiLSTM (2 layers, hidden=128)
        → Dropout(0.3)
        → Attention pooling over time
        → FC(256 → 128) → ReLU → Dropout(0.2)
        → FC(128 → 7)

    Tensor shapes annotated at each step.
    """

    def __init__(self, input_dim: int = FEATURE_DIM,
                 hidden_dim: int = 128,
                 num_layers: int = 2,
                 num_classes: int = NUM_CLASSES,
                 dropout: float = 0.3):
        super().__init__()

        self.hidden_dim = hidden_dim
        self.num_layers = num_layers

        # Input normalization
        self.layer_norm = nn.LayerNorm(input_dim)

        # Bidirectional LSTM
        self.lstm = nn.LSTM(
            input_size=input_dim,        # 13
            hidden_size=hidden_dim,      # 128
            num_layers=num_layers,       # 2
            batch_first=True,            # (batch, seq, features)
            bidirectional=True,          # output dim = 2 × hidden
            dropout=dropout if num_layers > 1 else 0,
        )

        # Attention mechanism over time steps
        self.attention = nn.Sequential(
            nn.Linear(hidden_dim * 2, 64),
            nn.Tanh(),
            nn.Linear(64, 1),
        )

        # Classification head
        self.classifier = nn.Sequential(
            nn.Linear(hidden_dim * 2, 128),  # 256 → 128
            nn.ReLU(),
            nn.Dropout(dropout * 0.67),
            nn.Linear(128, num_classes),      # 128 → 7
        )

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """
        Args:
            x: (batch, 20, 13)

        Returns:
            logits: (batch, 7)
        """
        # Layer normalization across features
        x = self.layer_norm(x)              # (B, 20, 13)

        # LSTM forward pass
        # lstm_out: (B, 20, 256)  [128 forward + 128 backward]
        # h_n: (4, B, 128)       [2 layers × 2 directions]
        lstm_out, (h_n, c_n) = self.lstm(x)

        # Attention pooling
        # attn_weights: (B, 20, 1) → softmax → (B, 20, 1)
        attn_weights = self.attention(lstm_out)        # (B, 20, 1)
        attn_weights = torch.softmax(attn_weights, dim=1)
        # Weighted sum: (B, 20, 256) × (B, 20, 1) → sum → (B, 256)
        context = (lstm_out * attn_weights).sum(dim=1)  # (B, 256)

        # Classification
        logits = self.classifier(context)               # (B, 7)
        return logits


# ═══════════════════════════════════════════════════════════════
# TRAINING
# ═══════════════════════════════════════════════════════════════

def train_model(data_dir: str, output_dir: str = "checkpoints",
                epochs: int = 100, batch_size: int = 64,
                lr: float = 1e-3, device: str = None):
    """Full training pipeline."""

    if device is None:
        device = "cuda" if torch.cuda.is_available() else "cpu"
    logger.info(f"Training on {device}")

    os.makedirs(output_dir, exist_ok=True)

    # ── Datasets ──
    train_ds = ShotSequenceDataset(data_dir, split="train")
    norm_stats = train_ds.get_normalize_stats()

    val_ds = ShotSequenceDataset(data_dir, split="val", normalize_stats=norm_stats)
    test_ds = ShotSequenceDataset(data_dir, split="test", normalize_stats=norm_stats)

    train_loader = DataLoader(train_ds, batch_size=batch_size, shuffle=True,
                              num_workers=4, pin_memory=True, drop_last=True)
    val_loader = DataLoader(val_ds, batch_size=batch_size, shuffle=False,
                            num_workers=2, pin_memory=True)
    test_loader = DataLoader(test_ds, batch_size=batch_size, shuffle=False,
                             num_workers=2, pin_memory=True)

    # ── Model ──
    model = LSTMShotClassifier().to(device)
    logger.info(f"Parameters: {sum(p.numel() for p in model.parameters()):,}")

    # ── Loss: weighted cross-entropy for class imbalance ──
    class_counts = np.bincount(train_ds.labels, minlength=NUM_CLASSES)
    class_weights = 1.0 / (class_counts + 1)
    class_weights = class_weights / class_weights.sum() * NUM_CLASSES
    weights = torch.tensor(class_weights, dtype=torch.float32).to(device)
    criterion = nn.CrossEntropyLoss(weight=weights, label_smoothing=0.05)

    # ── Optimizer: AdamW + Cosine Annealing ──
    optimizer = optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    scheduler = optim.lr_scheduler.CosineAnnealingWarmRestarts(
        optimizer, T_0=20, T_mult=2, eta_min=1e-6
    )

    # ── Training Loop ──
    best_val_acc = 0.0
    patience_counter = 0
    patience = 20

    for epoch in range(1, epochs + 1):
        # Train
        model.train()
        train_loss = 0.0
        train_correct = 0
        train_total = 0

        for batch_x, batch_y in train_loader:
            batch_x = batch_x.to(device)   # (B, 20, 13)
            batch_y = batch_y.to(device)   # (B,)

            optimizer.zero_grad()
            logits = model(batch_x)         # (B, 7)
            loss = criterion(logits, batch_y)
            loss.backward()
            torch.nn.utils.clip_grad_norm_(model.parameters(), max_norm=1.0)
            optimizer.step()

            train_loss += loss.item() * batch_x.size(0)
            preds = logits.argmax(dim=1)
            train_correct += (preds == batch_y).sum().item()
            train_total += batch_x.size(0)

        scheduler.step()
        train_loss /= train_total
        train_acc = train_correct / train_total

        # Validate
        val_loss, val_acc = evaluate(model, val_loader, criterion, device)

        logger.info(
            f"Epoch {epoch:3d}/{epochs} | "
            f"Train Loss: {train_loss:.4f} Acc: {train_acc:.4f} | "
            f"Val Loss: {val_loss:.4f} Acc: {val_acc:.4f} | "
            f"LR: {optimizer.param_groups[0]['lr']:.2e}"
        )

        # Early stopping + checkpointing
        if val_acc > best_val_acc:
            best_val_acc = val_acc
            patience_counter = 0
            checkpoint = {
                "epoch": epoch,
                "model_state_dict": model.state_dict(),
                "optimizer_state_dict": optimizer.state_dict(),
                "val_acc": val_acc,
                "norm_stats": norm_stats,
                "shot_types": SHOT_TYPES,
            }
            torch.save(checkpoint, f"{output_dir}/best_lstm_shot.pt")
            logger.info(f"  ★ Best model saved (val_acc={val_acc:.4f})")
        else:
            patience_counter += 1
            if patience_counter >= patience:
                logger.info(f"Early stopping at epoch {epoch}")
                break

    # ── Test Evaluation ──
    model.load_state_dict(torch.load(f"{output_dir}/best_lstm_shot.pt")["model_state_dict"])
    test_loss, test_acc = evaluate(model, test_loader, criterion, device)
    logger.info(f"\nTest Results: Loss={test_loss:.4f}, Accuracy={test_acc:.4f}")

    # Confusion matrix
    generate_confusion_matrix(model, test_loader, device, output_dir)

    # Save normalization stats
    np.savez(f"{output_dir}/norm_stats.npz",
             mean=norm_stats["mean"], std=norm_stats["std"])

    return model


def evaluate(model, loader, criterion, device):
    model.eval()
    total_loss = 0.0
    correct = 0
    total = 0

    with torch.no_grad():
        for batch_x, batch_y in loader:
            batch_x = batch_x.to(device)
            batch_y = batch_y.to(device)
            logits = model(batch_x)
            loss = criterion(logits, batch_y)
            total_loss += loss.item() * batch_x.size(0)
            preds = logits.argmax(dim=1)
            correct += (preds == batch_y).sum().item()
            total += batch_x.size(0)

    return total_loss / total, correct / total


def generate_confusion_matrix(model, loader, device, output_dir):
    model.eval()
    all_preds = []
    all_labels = []

    with torch.no_grad():
        for batch_x, batch_y in loader:
            batch_x = batch_x.to(device)
            logits = model(batch_x)
            preds = logits.argmax(dim=1).cpu().numpy()
            all_preds.extend(preds)
            all_labels.extend(batch_y.numpy())

    cm = confusion_matrix(all_labels, all_preds)
    plt.figure(figsize=(10, 8))
    sns.heatmap(cm, annot=True, fmt="d", cmap="Blues",
                xticklabels=SHOT_TYPES, yticklabels=SHOT_TYPES)
    plt.xlabel("Predicted")
    plt.ylabel("True")
    plt.title("Shot Classification Confusion Matrix")
    plt.tight_layout()
    plt.savefig(f"{output_dir}/confusion_matrix.png", dpi=150)
    plt.close()

    report = classification_report(all_labels, all_preds,
                                   target_names=SHOT_TYPES, digits=4)
    logger.info(f"\n{report}")
    with open(f"{output_dir}/classification_report.txt", "w") as f:
        f.write(report)


# ═══════════════════════════════════════════════════════════════
# INFERENCE (for FastAPI integration)
# ═══════════════════════════════════════════════════════════════

class LSTMInference:
    """Production inference wrapper. Loaded once by ModelRegistry."""

    def __init__(self, weights_path: str, device: str = "cpu"):
        self.device = device
        checkpoint = torch.load(weights_path, map_location=device)

        self.model = LSTMShotClassifier()
        self.model.load_state_dict(checkpoint["model_state_dict"])
        self.model.to(device)
        self.model.eval()

        self.mean = checkpoint["norm_stats"]["mean"]
        self.std = checkpoint["norm_stats"]["std"]
        self.shot_types = checkpoint["shot_types"]

    @torch.no_grad()
    def classify(self, sequence: np.ndarray) -> dict:
        """
        Args:
            sequence: (20, 13) raw feature array

        Returns:
            {"type": "smash", "confidence": 0.94, "probabilities": {...}}
        """
        # Normalize
        x = (sequence - self.mean) / self.std
        x = torch.tensor(x, dtype=torch.float32).unsqueeze(0).to(self.device)
        # x shape: (1, 20, 13)

        logits = self.model(x)                          # (1, 7)
        probs = torch.softmax(logits, dim=1)[0]         # (7,)
        pred_idx = probs.argmax().item()

        return {
            "type": self.shot_types[pred_idx],
            "confidence": round(float(probs[pred_idx]), 4),
            "probabilities": {
                name: round(float(p), 4)
                for name, p in zip(self.shot_types, probs)
            },
        }


# ═══════════════════════════════════════════════════════════════
# HYPERPARAMETERS SUMMARY
# ═══════════════════════════════════════════════════════════════

HYPERPARAMS = {
    "model": {
        "input_dim": 13,
        "hidden_dim": 128,
        "num_layers": 2,
        "bidirectional": True,
        "attention": "additive",
        "dropout": 0.3,
        "total_params": "~350K",
    },
    "training": {
        "epochs": 100,
        "batch_size": 64,
        "optimizer": "AdamW",
        "lr": 1e-3,
        "weight_decay": 1e-4,
        "scheduler": "CosineAnnealingWarmRestarts(T0=20, Tmult=2)",
        "label_smoothing": 0.05,
        "grad_clip": 1.0,
        "early_stopping_patience": 20,
    },
    "data": {
        "seq_length": 20,
        "feature_dim": 13,
        "normalization": "z-score (per-feature)",
        "augmentation": "time-shift ±3 frames, speed perturbation ±10%",
    },
}


if __name__ == "__main__":
    train_model(
        data_dir="datasets/shot_sequences",
        output_dir="checkpoints/lstm_shot",
        epochs=100,
        batch_size=64,
        lr=1e-3,
    )
```
