from fastapi import FastAPI, UploadFile, File, Response
import io
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
import numpy as np
import cv2
import torch
from segment_anything import sam_model_registry, SamPredictor

app = FastAPI(title="SAM Embedding Server")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
print(f"Using device: {DEVICE}")

MODEL_TYPE = "vit_b"
CHECKPOINT_PATH = "model/sam_vit_b_01ec64.pth"

print("Loading SAM model into memory..")
sam = sam_model_registry[MODEL_TYPE](checkpoint=CHECKPOINT_PATH)
sam.to(device=DEVICE)
predictor = SamPredictor(sam)
print("Model loaded successfully!")

@app.get("/health")
def health_check():
    return {
        "message": "Server is healthy"
    }

@app.post("/api/process/image")
async def process_image(file: UploadFile = File(...)):
    try:
        contents = await file.read()    # Raw byte format
        nparr = np.frombuffer(contents, np.uint8)    # byte -> 1-D numpy array
        image = cv2.imdecode(nparr, cv2.IMREAD_COLOR)    # array -> OpenCV image

        image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)    # BGR(OpenCV default) -> RGB

        predictor.set_image(image_rgb)   # give the image to SAM

        image_embedding = predictor.get_image_embedding().cpu().numpy()    # Extract embedding
        buffer = io.BytesIO()
        np.save(buffer, image_embedding)
        buffer.seek(0)

        return Response(content=buffer.read(), media_type="application/octet-stream")
    
    except Exception as e:
        return {"error" : str(e)}
    
# if __name__ == "__main__":
#     uvicorn.run(app, host="0.0.0.0", port=8000)








