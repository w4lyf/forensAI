import React, { useState } from 'react';
import { FlipHorizontal, Trash2, Layers, Wand2 } from 'lucide-react';
import { generateAIImage } from '../api'; // Import the API function

const EditorToolbar = ({ canvas }) => {
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);

  const getActive = () => canvas?.getActiveObject();

  // --- Existing Helper Functions ---
  const handleFlip = () => {
    const active = getActive();
    if (active) {
      active.set('flipX', !active.flipX);
      canvas.renderAll();
    }
  };

  const handleDelete = () => {
    const active = getActive();
    if (active) {
      canvas.remove(active);
      canvas.discardActiveObject();
      canvas.requestRenderAll();
    }
  };

  const handleBringToFront = () => {
    const active = getActive();
    if (active) {
      canvas.bringObjectToFront(active);
      canvas.requestRenderAll();
    }
  };

  // --- NEW: AI Generation Logic (Fixed for Fabric v6) ---
  const handleAIGenerate = async () => {
    const active = getActive();
    if (!active || !prompt) return;

    setIsGenerating(true);

    const sketchNegativePrompt = "colored lines, colored background, washout";

    try {
      // 1. Convert current Fabric Object to a Blob
      const clone = await active.clone();
      const dataURL = clone.toDataURL({ format: 'png', multiplier: 2 });
      const blob = await (await fetch(dataURL)).blob();

      // 2. Send to Python Backend
      const resultBlob = await generateAIImage(blob, prompt, sketchNegativePrompt);

      // 3. Create new URL from the result
      const newImageUrl = URL.createObjectURL(resultBlob);
      
      // 4. Update the Fabric Object (The Fix: Use await, not callback)
      await active.setSrc(newImageUrl); 
      
      // 5. Refresh Canvas
      canvas.renderAll();
      setIsGenerating(false);
      console.log("AI Transformation Complete");

    } catch (error) {
      console.error("Error:", error);
      setIsGenerating(false);
    }
  };

  return (
    <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-white px-4 py-2 rounded-full shadow-lg flex items-center space-x-4 border border-gray-200 z-10">
      
      {/* Standard Tools */}
      <button onClick={handleFlip} className="text-slate-700 hover:text-blue-600 transition p-1"><FlipHorizontal size={20} /></button>
      <button onClick={handleBringToFront} className="text-slate-700 hover:text-blue-600 transition p-1"><Layers size={20} /></button>
      <button onClick={handleDelete} className="text-red-500 hover:text-red-700 transition p-1"><Trash2 size={20} /></button>

      <div className="w-px h-6 bg-gray-300 mx-2"></div> 

      {/* AI Tools */}
      <div className="flex items-center space-x-2">
        <input 
          type="text" 
          placeholder="e.g. make it older" 
          className="text-xs border border-gray-300 rounded px-2 py-1 w-32 focus:outline-none focus:border-blue-500 text-black"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
        />
        <button 
          onClick={handleAIGenerate} 
          disabled={isGenerating}
          className={`p-1 rounded transition ${isGenerating ? 'bg-gray-200 text-gray-400' : 'bg-blue-100 text-blue-600 hover:bg-blue-200'}`}
        >
          <Wand2 size={18} className={isGenerating ? "animate-spin" : ""} />
        </button>
      </div>
    </div>
  );
};

export default EditorToolbar;