import React, { useState, useEffect } from 'react';
import { 
  FlipHorizontal, 
  Trash2, 
  Layers, 
  Wand2, 
  Group, 
  Ungroup, 
  Lock, 
  Unlock 
} from 'lucide-react';

const EditorToolbar = ({ canvas, onToggleAI, isAIChatOpen }) => {
  const [prompt, setPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGrouped, setIsGrouped] = useState(false);
  const [isLocked, setIsLocked] = useState(false);

  // --- 1. Smart UI Updates ---
  useEffect(() => {
    if (!canvas) return;

    const updateState = () => {
      const active = canvas.getActiveObject();
      if (!active) {
        setIsGrouped(false);
        setIsLocked(false);
        return;
      }

      // If it's a Group object, we can Ungroup it
      setIsGrouped(active.type === 'group');

      // Check lock status
      setIsLocked(active.lockMovementX === true);
    };

    // Listen to all selection events
    canvas.on('selection:created', updateState);
    canvas.on('selection:updated', updateState);
    canvas.on('selection:cleared', updateState);

    return () => {
      canvas.off('selection:created', updateState);
      canvas.off('selection:updated', updateState);
      canvas.off('selection:cleared', updateState);
    };
  }, [canvas]);

  const getActive = () => canvas?.getActiveObject();

  // --- 2. Fixed Grouping Logic ---
  const handleGroup = () => {
    if (!canvas) return;
    const active = canvas.getActiveObject();
    if (!active) return;

    if (active.type === 'activeSelection') {
      // GROUP: Convert temporary selection to permanent Group
      const group = active.toGroup();
      group.set('name', `group_${Date.now()}`); // Give it a name for the Layers panel
      canvas.requestRenderAll();
      
      // Manually trigger update so the button icon changes to 'Ungroup'
      setIsGrouped(true);
      canvas.fire('selection:updated', { target: group });

    } else if (active.type === 'group') {
      // UNGROUP: Break it back into individual objects
      const selection = active.toActiveSelection();
      canvas.requestRenderAll();
      
      setIsGrouped(false);
      canvas.fire('selection:created', { target: selection });
    }
  };

  const handleLock = () => {
    const active = getActive();
    if (active) {
      const newState = !isLocked;
      active.set({
        lockMovementX: newState,
        lockMovementY: newState,
        lockScalingX: newState,
        lockScalingY: newState,
        lockRotation: newState
      });
      // We keep 'selectable' true so they can see it's locked in the Layers panel
      setIsLocked(newState);
      canvas.requestRenderAll();
    }
  };

  // ... (Keep existing Flip/Delete/BringToFront helpers) ...
  const handleFlip = () => {
      const active = getActive();
      if (active) { active.set('flipX', !active.flipX); canvas.renderAll(); }
  };
  const handleDelete = () => {
      const active = getActive();
      if (active) { canvas.remove(active); canvas.discardActiveObject(); canvas.requestRenderAll(); }
  };
  const handleBringToFront = () => {
      const active = getActive();
      if (active) { canvas.bringObjectToFront(active); canvas.requestRenderAll(); }
  };

  return (
    <div className="absolute top-4 left-1/2 transform -translate-x-1/2 bg-white px-4 py-2 rounded-full shadow-lg flex items-center space-x-4 border border-gray-200 z-10">
      
      {/* Manipulation Tools */}
      <div className="flex items-center space-x-1">
        <button onClick={handleFlip} className="text-slate-700 hover:text-blue-600 p-1.5 rounded hover:bg-slate-100 transition" title="Flip"><FlipHorizontal size={18} /></button>
        <button onClick={handleBringToFront} className="text-slate-700 hover:text-blue-600 p-1.5 rounded hover:bg-slate-100 transition" title="To Front"><Layers size={18} /></button>
        
        <button onClick={handleLock} className={`p-1.5 rounded transition ${isLocked ? 'text-red-500 bg-red-50' : 'text-slate-700 hover:text-blue-600 hover:bg-slate-100'}`}>
            {isLocked ? <Lock size={18} /> : <Unlock size={18} />}
        </button>

        <button onClick={handleGroup} className="text-slate-700 hover:text-blue-600 p-1.5 rounded hover:bg-slate-100 transition">
            {isGrouped ? <Ungroup size={18} /> : <Group size={18} />}
        </button>
      </div>

      <div className="w-px h-6 bg-gray-300 mx-1"></div> 

      {/* Delete */}
      <button onClick={handleDelete} className="text-red-500 hover:text-red-700 p-1.5 rounded hover:bg-red-50 transition"><Trash2 size={18} /></button>

      <div className="w-px h-6 bg-gray-300 mx-1"></div> 

      {/* AI Toggle */}
      <button onClick={onToggleAI} className={`flex items-center space-x-2 px-3 py-1.5 rounded-full transition-all ${isAIChatOpen ? 'bg-indigo-600 text-white shadow-md' : 'bg-indigo-50 text-indigo-600 hover:bg-indigo-100'}`}>
        <Wand2 size={16} />
        <span className="text-sm font-medium">AI Studio</span>
      </button>

    </div>
  );
};

export default EditorToolbar;