import React, { useState, useRef, useEffect } from 'react';
// IMPORTS: Added generateGeminiImage
import { generateAIImage, generateGeminiImage } from '../api'; 
import { X, Send, Loader2, Zap, Cloud } from 'lucide-react'; 

const AIChatPanel = ({ isOpen, onClose, canvas }) => {
  const [messages, setMessages] = useState([
    { role: 'ai', type: 'text', content: "Select an object and choose your model." }
  ]);
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  
  // NEW: State for the Toggle ('local' or 'gemini')
  const [mode, setMode] = useState('local'); 
  
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!prompt.trim() || !canvas) return;

    const activeObject = canvas.getActiveObject();
    if (!activeObject) {
      setMessages(prev => [...prev, { role: 'ai', type: 'text', content: "⚠️ Please select an item on the canvas first!" }]);
      return;
    }

    // 1. Capture Image
    const clone = await activeObject.clone();
    const imageBase64 = clone.toDataURL({ format: 'png', multiplier: 2 });
    const response = await fetch(imageBase64);
    const blob = await response.blob();
    const objectUrl = URL.createObjectURL(blob);

    // 2. Add User Message
    const newMessage = { 
      role: 'user', 
      content: prompt, 
      image: objectUrl 
    };
    setMessages(prev => [...prev, newMessage]);
    setPrompt("");
    setIsGenerating(true);

    try {
      let resultBlob;

      // --- 3. THE DIVERTER LOGIC ---
      if (mode === 'local') {
        // Option A: Local GPU (Stable Diffusion)
        const negativePrompt = "photorealistic, color, smooth, photograph, 3d render, blurry, deformed";
        resultBlob = await generateAIImage(blob, newMessage.content, negativePrompt);
      } else {
        // Option B: Gemini Bridge
        // Note: This expects your 'api.js' to have generateGeminiImage implemented!
        resultBlob = await generateGeminiImage(blob, newMessage.content);
      }
      
      const resultUrl = URL.createObjectURL(resultBlob);

      // 4. Add AI Response
      setMessages(prev => [...prev, { 
        role: 'ai', 
        type: 'image', 
        content: resultUrl,
        modelUsed: mode // We track this to show the icon in the chat bubble
      }]);

    } catch (error) {
      console.error(error);
      const errText = mode === 'gemini' 
        ? "Gemini Timeout. Is your external script running?" 
        : "Error generating image.";
      setMessages(prev => [...prev, { role: 'ai', type: 'text', content: errText }]);
    } finally {
      setIsGenerating(false);
    }
  };

const handleAddToCanvas = (imgUrl) => {
    if(!canvas) return;
    
    import('fabric').then(({ FabricImage }) => {
        FabricImage.fromURL(imgUrl, { crossOrigin: 'anonymous' }).then((img) => {
            img.set({ left: 150, top: 150 });
            img.scaleToWidth(200);
            
            // --- NEW: AI SMART NAMING ---
            const aiCount = canvas.getObjects().filter(o => o.name?.startsWith('ai_')).length + 1;
            img.set('name', `ai_component_${aiCount}`);
            // ----------------------------

            canvas.add(img);
            canvas.setActiveObject(img);
            canvas.renderAll();
        });
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed top-0 left-20 h-full w-80 bg-gray-900 border-r border-gray-700 shadow-2xl flex flex-col z-50 transition-all duration-300">
      
      {/* Header */}
      <div className="p-4 border-b border-gray-700 flex justify-between items-center bg-gray-800">
        <h2 className="text-white font-bold text-lg flex items-center gap-2">
          ✨ AI Studio
        </h2>
        <button onClick={onClose} className="text-gray-400 hover:text-white transition">
          <X size={20} />
        </button>
      </div>

      {/* Chat Area */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-900 scrollbar-thin scrollbar-thumb-gray-700">
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
            
            <div className={`max-w-[90%] p-3 rounded-lg text-sm shadow-md ${
              msg.role === 'user' ? 'bg-blue-600 text-white rounded-br-none' : 'bg-gray-700 text-gray-200 rounded-bl-none'
            }`}>
              
               {/* Context Label (Shows which AI was used) */}
               {msg.role === 'ai' && msg.modelUsed && (
                <div className="flex items-center gap-1 text-[10px] uppercase text-gray-400 mb-1">
                  {msg.modelUsed === 'local' ? <Zap size={10} /> : <Cloud size={10} />}
                  {msg.modelUsed === 'local' ? 'Local GPU' : 'Gemini Bridge'}
                </div>
              )}

              {msg.image && (
                <div className="mb-2">
                   <img src={msg.image} alt="Input" className="w-16 h-16 object-cover rounded border border-white/20" />
                </div>
              )}
              
              {msg.content && msg.type !== 'image' && <p>{msg.content}</p>}

              {msg.type === 'image' && (
                <div className="flex flex-col gap-2">
                   <img src={msg.content} alt="AI Result" className="w-full rounded-md border border-gray-600" />
                   <button 
                     onClick={() => handleAddToCanvas(msg.content)}
                     className="bg-green-600 hover:bg-green-700 text-white text-xs py-2 px-2 rounded w-full font-bold uppercase transition"
                   >
                     + Add to Canvas
                   </button>
                </div>
              )}
            </div>
          </div>
        ))}
        
        {isGenerating && (
          <div className="flex items-start">
             <div className="bg-gray-700 p-3 rounded-lg rounded-bl-none text-gray-400 text-xs flex items-center gap-2">
               <Loader2 size={14} className="animate-spin" /> 
               {mode === 'local' ? 'Running on Local GPU...' : 'Waiting for External Script...'}
             </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input & Toggle Area */}
      <div className="p-4 bg-gray-800 border-t border-gray-700">
        
        {/* NEW: The Toggle Switch */}
        <div className="flex bg-gray-900 rounded-lg p-1 mb-3 border border-gray-600">
          <button 
            onClick={() => setMode('local')}
            className={`flex-1 flex items-center justify-center gap-2 py-1.5 text-xs font-medium rounded-md transition-all ${
              mode === 'local' 
                ? 'bg-gray-700 text-white shadow' 
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Zap size={14} /> Local (SD)
          </button>
          <button 
            onClick={() => setMode('gemini')}
            className={`flex-1 flex items-center justify-center gap-2 py-1.5 text-xs font-medium rounded-md transition-all ${
              mode === 'gemini' 
                ? 'bg-blue-900 text-blue-100 shadow' 
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <Cloud size={14} /> Gemini
          </button>
        </div>

        {/* Input Field */}
        <div className="flex gap-2">
          <input
            type="text"
            className="flex-1 bg-gray-900 border border-gray-600 text-white rounded-md px-3 py-2 text-sm focus:outline-none focus:border-blue-500"
            placeholder={mode === 'local' ? "Edit instructions..." : "Gemini prompt..."}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSend()}
            disabled={isGenerating}
          />
          <button 
            onClick={handleSend}
            disabled={isGenerating}
            className="bg-blue-600 hover:bg-blue-700 text-white p-2 rounded-md transition"
          >
            <Send size={18} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AIChatPanel;