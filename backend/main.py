from fastapi import FastAPI, UploadFile, Form, File
from fastapi.middleware.cors import CORSMiddleware
from transformers import SamModel, SamProcessor
import torch
from contextlib import asynccontextmanager
import cv2
import numpy as np
from PIL import Image
import io

# This dictionary will hold our loaded model so it stays in memory
ml_models = {}

@asynccontextmanager
async def lifespan(app: FastAPI):
    print("Loading SAM Model... This might take a minute...")
    # Automatically use GPU if you have one, otherwise CPU
    device = "cuda" if torch.cuda.is_available() else "cpu"
    
    # Load the processor and the model
    ml_models["processor"] = SamProcessor.from_pretrained("facebook/sam-vit-base")
    ml_models["model"] = SamModel.from_pretrained("facebook/sam-vit-base").to(device)
    
    print(f"Model successfully loaded on {device}!")
    yield
    # Clean up when the server shuts down
    ml_models.clear()

# Initialize FastAPI with the lifespan
app = FastAPI(lifespan=lifespan)

# Allow your React frontend to talk to this backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # In production, change this to your React app's URL
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

import cv2
import numpy as np
from PIL import Image
import io

# --- Add this helper function above your route ---
def mask_to_svg_path(mask_array):
    """
    Takes a PyTorch boolean mask and traces its edges using OpenCV
    to generate an SVG path string.
    """
    # 1. Convert boolean mask (True/False) to an 8-bit image (255/0)
    mask_8bit = (mask_array * 255).astype(np.uint8)
    
    # 2. Find contours (the exact boundary lines)
    contours, _ = cv2.findContours(mask_8bit, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    
    if not contours:
        return ""

    # 3. Translate OpenCV coordinates into an SVG string
    svg_path = ""
    for contour in contours:
        contour = contour.squeeze() 
        if contour.ndim == 1: # Skip tiny single-pixel noise
            continue
            
        for i, point in enumerate(contour):
            px, py = point
            command = "M" if i == 0 else "L" # Move to start, Line to rest
            svg_path += f"{command} {px} {py} "
        svg_path += "Z " # Close the loop
        
    return svg_path.strip()


# --- Replace your existing @app.post route with this ---
@app.post("/api/process/image")
async def process_image(file: UploadFile = File(...), x: int = Form(...), y: int = Form(...)):
    # 1. Decode the image sent by React into a standard PIL Image
    image_data = await file.read()
    image = Image.open(io.BytesIO(image_data)).convert("RGB")
    
    # 2. Retrieve our pre-loaded model from memory
    processor = ml_models["processor"]
    model = ml_models["model"]
    device = model.device

    # 3. Format the data for the Transformer
    # SAM expects points in a specific tensor shape: [[[x, y]]]
    inputs = processor(image, input_points=[[[x, y]]], return_tensors="pt").to(device)
    
    # 4. The actual AI logic (Forward Pass)
    with torch.no_grad():
        outputs = model(**inputs)
    
    # 5. Extract the mask from the raw tensor output
    # SAM returns a few variations; post_process_masks scales it back to original image size
    masks = processor.image_processor.post_process_masks(
        outputs.pred_masks.cpu(), 
        inputs["original_sizes"].cpu(), 
        inputs["reshaped_input_sizes"].cpu()
    )
    
    # The output is deeply nested. We grab the highest confidence mask [batch][point][mask]
    best_mask = masks[0][0][0].numpy() 
    
    # 6. Convert the grid of pixels into an SVG vector line
    actual_svg_path = mask_to_svg_path(best_mask)
    
    return {
        "status": "success",
        "svg_path": actual_svg_path,
        "width": image.width,
        "height": image.height
    }