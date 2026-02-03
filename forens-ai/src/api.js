import axios from 'axios';

const API_URL = 'http://localhost:8000';

// 1. LOCAL (Stable Diffusion)
export const generateAIImage = async (imageBlob, promptText, negativePromptText = "") => {
  const formData = new FormData();
  formData.append('file', imageBlob);
  formData.append('prompt', promptText);
  formData.append('negative_prompt', negativePromptText);

  // Hits /generate
  const response = await axios.post(`${API_URL}/generate`, formData, { responseType: 'blob' });
  return response.data;
};

// 2. REMOTE (Gemini Bridge)
export const generateGeminiImage = async (imageBlob, promptText) => {
  const formData = new FormData();
  formData.append('file', imageBlob);
  formData.append('prompt', promptText);

  // Hits /gemini/generate (Routed to gemini.py)
  const response = await axios.post(`${API_URL}/gemini/generate`, formData, { responseType: 'blob' });
  return response.data;
};

// 3. MATCHING
export const matchFaceInDatabase = async (imageBlob) => {
    const formData = new FormData();
    formData.append('file', imageBlob);
    const response = await axios.post(`${API_URL}/match`, formData);
    return response.data; 
};