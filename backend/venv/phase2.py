import os
from PIL import Image
import torch
from facenet_pytorch import MTCNN, InceptionResnetV1

# --- 1. SETUP MODELS ---
mtcnn = MTCNN(keep_all=False, device='cpu')
resnet = InceptionResnetV1(pretrained='vggface2').eval()

# --- 2. LOAD DATABASE ---
database_embeddings = []

def load_database():
    print("[Forensics] Indexing Criminal Database...")
    db_path = "./database"

    if not os.path.exists(db_path):
        raise RuntimeError("Database folder ./database does not exist")

    for filename in os.listdir(db_path):
        if filename.lower().endswith((".jpg", ".png", ".jpeg")):
            path = os.path.join(db_path, filename)
            try:
                img = Image.open(path).convert("RGB")
                face_tensor = mtcnn(img)

                if face_tensor is None:
                    print(f"[Skip] No face found in {filename}")
                    continue

                embedding = resnet(face_tensor.unsqueeze(0))

                database_embeddings.append({
                    "filename": filename,
                    "embedding": embedding.detach()
                })

            except Exception as e:
                print(f"[Error] {filename}: {e}")

    print(f"[Forensics] Indexed {len(database_embeddings)} suspects\n")


# --- 3. MATCH HARDCODED IMAGE ---
def match_face(image_path="face1.png"):
    if not os.path.exists(image_path):
        raise RuntimeError(f"Input image {image_path} not found")

    print(f"[Forensics] Matching {image_path}...\n")

    input_image = Image.open(image_path).convert("RGB")
    face_tensor = mtcnn(input_image)

    if face_tensor is None:
        raise RuntimeError("No face detected in input image")

    input_embedding = resnet(face_tensor.unsqueeze(0))

    matches = []
    for suspect in database_embeddings:
        dist = (input_embedding - suspect["embedding"]).norm().item()

        # Similarity heuristic (same as your API)
        similarity = max(0, (1.4 - dist) * 100)

        if similarity > 10:
            matches.append({
                "suspect_id": suspect["filename"],
                "similarity": round(similarity, 2),
                "distance": round(dist, 4)
            })

    matches.sort(key=lambda x: x["similarity"], reverse=True)
    return matches[:3]


# --- 4. RUN TEST ---
if __name__ == "__main__":
    load_database()

    if not database_embeddings:
        print("Database is empty. Add images to ./database")
        exit(1)

    results = match_face("f1-001-01-sz1.jpg")

    if not results:
        print("No matches found.")
    else:
        print("Top Matches:")
        for r in results:
            print(
                f" - {r['suspect_id']} | "
                f"Similarity: {r['similarity']}% | "
                f"Distance: {r['distance']}"
            )
