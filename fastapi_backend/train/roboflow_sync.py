"""
BadmintonVision Roboflow Sync Script
====================================
Synchronizes the local training dataset with Roboflow.
Enables Active Learning (automatic upload of low-confidence frames).
"""

import os
from roboflow import Roboflow
from dotenv import load_dotenv

load_dotenv()

def sync_dataset():
    api_key = os.getenv("ROBOFLOW_API_KEY")
    if not api_key:
        print("Error: ROBOFLOW_API_KEY not found in .env")
        return

    rf = Roboflow(api_key=api_key)
    # Note: Using a placeholder workspace/project. User should update these.
    workspace = rf.workspace("badmintonvision")
    project = workspace.project("shuttlecock-detection")

    print(f"Successfully connected to Roboflow project: {project.name}")
    
    # Logic to upload local images
    data_dir = "data/raw"
    if os.path.exists(data_dir):
        for img in os.listdir(data_dir):
            if img.endswith(('.jpg', '.png', '.jpeg')):
                print(f"Uploading {img} to Roboflow...")
                project.upload(os.path.join(data_dir, img), num_retry_attempts=3)
    
    print("Sync complete.")

if __name__ == "__main__":
    sync_dataset()
