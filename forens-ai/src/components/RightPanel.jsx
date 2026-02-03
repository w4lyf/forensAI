import React, { useState, useEffect } from 'react';
import { Layers, Grid, ChevronRight, ChevronDown, Box, Image as FabricImage } from 'lucide-react';

const RightPanel = ({ 
  activeCategory, 
  assets, 
  onAssetClick, 
  onSaveClick, 
  onOpenClick, // NEW PROP
  onResetClick, 
  onCompareClick,
  canvas
}) => {
  const [activeTab, setActiveTab] = useState('library');
  const [canvasObjects, setCanvasObjects] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);

  useEffect(() => {
    if (!canvas) return;
    const updateLayers = () => {
      const objs = canvas.getObjects().slice().reverse();
      setCanvasObjects([...objs]);
      const active = canvas.getActiveObject();
      if (active) {
        if (active.type === 'activeSelection') {
           setSelectedIds(active._objects || []);
        } else {
           setSelectedIds([active]);
        }
      } else {
        setSelectedIds([]);
      }
    };
    canvas.on('object:added', updateLayers);
    canvas.on('object:removed', updateLayers);
    canvas.on('object:modified', updateLayers);
    canvas.on('selection:created', updateLayers);
    canvas.on('selection:updated', updateLayers);
    canvas.on('selection:cleared', updateLayers);
    updateLayers();
    return () => {
      canvas.off('object:added', updateLayers);
      canvas.off('object:removed', updateLayers);
      canvas.off('object:modified', updateLayers);
      canvas.off('selection:created', updateLayers);
      canvas.off('selection:updated', updateLayers);
      canvas.off('selection:cleared', updateLayers);
    };
  }, [canvas]);

  const handleLayerClick = (obj) => {
    if (!canvas) return;
    canvas.discardActiveObject();
    canvas.setActiveObject(obj);
    canvas.requestRenderAll();
  };

  return (
    <div className="w-96 bg-[#132F4C] flex flex-col h-full text-white border-l border-slate-700 shadow-xl z-20">
      
      {/* Top Action Buttons */}
      <div className="flex justify-around p-4 border-b border-slate-600 bg-[#0f253e]">
        <ActionButton label="OPEN" onClick={onOpenClick} /> {/* NEW BUTTON */}
        <ActionButton label="SAVE" onClick={onSaveClick} />
        <ActionButton label="RESET" onClick={onResetClick} />
        <ActionButton label="COMPARE" onClick={onCompareClick} />
      </div>

      <div className="flex border-b border-slate-600">
        <button 
          onClick={() => setActiveTab('library')}
          className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 ${activeTab === 'library' ? 'bg-[#1e4063] text-blue-200 border-b-2 border-blue-400' : 'text-slate-400 hover:bg-[#1a3a5a]'}`}
        >
          <Grid size={14} /> Library
        </button>
        <button 
          onClick={() => setActiveTab('layers')}
          className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 ${activeTab === 'layers' ? 'bg-[#1e4063] text-blue-200 border-b-2 border-blue-400' : 'text-slate-400 hover:bg-[#1a3a5a]'}`}
        >
          <Layers size={14} /> Layers
        </button>
      </div>

      <div className="flex-1 overflow-y-auto bg-[#132F4C]">
        {activeTab === 'library' && (
          <div className="p-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3 px-2 mt-2">
              {activeCategory} Components
            </h2>
            <div className="grid grid-cols-3 gap-2">
              {assets.map((asset, index) => (
                <div 
                  key={index} 
                  className="aspect-square bg-white flex items-center justify-center cursor-pointer hover:ring-2 hover:ring-blue-400 rounded-sm transition-all"
                  onClick={() => onAssetClick(asset)}
                >
                  <img src={asset} alt="asset" className="w-full h-full object-contain p-1" />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'layers' && (
          <div className="p-2 space-y-1">
             {canvasObjects.length === 0 ? (
               <div className="text-slate-500 text-center text-xs mt-10 italic">Canvas is empty</div>
             ) : (
               canvasObjects.map((obj, i) => (
                 <LayerItem 
                   key={i} 
                   obj={obj} 
                   isSelected={selectedIds.includes(obj)} 
                   onClick={() => handleLayerClick(obj)}
                 />
               ))
             )}
          </div>
        )}
      </div>
    </div>
  );
};

const LayerItem = ({ obj, isSelected, onClick, depth = 0 }) => {
  const isGroup = obj.type === 'group';
  let displayName = obj.name;
  if (!displayName) { displayName = isGroup ? "Untitled Group" : "Object"; }
  const [expanded, setExpanded] = useState(true);

  return (
    <div>
      <div 
        onClick={(e) => { e.stopPropagation(); if (depth === 0) onClick(obj); }}
        className={`flex items-center p-2 rounded cursor-pointer text-sm select-none transition-colors border-b border-white/5 
          ${isSelected ? 'bg-blue-600 text-white' : 'hover:bg-[#1e4063] text-slate-300'}
          ${depth > 0 ? 'opacity-70 bg-[#0f253e]' : ''}
        `}
        style={{ paddingLeft: `${depth * 16 + 8}px` }}
      >
        <div className="w-4 mr-1 flex justify-center">
            {isGroup && (
            <button onClick={(e) => { e.stopPropagation(); setExpanded(!expanded); }} className="hover:text-white">
                {expanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
            </button>
            )}
        </div>
        {isGroup ? <Box size={14} className="mr-2 text-yellow-400"/> : <FabricImage size={14} className="mr-2 text-blue-300"/>}
        <span className="truncate flex-1 font-mono text-xs">{displayName}</span>
      </div>
      {isGroup && expanded && obj._objects && (
        <div className="border-l border-slate-600 ml-[18px]">
           {obj._objects.map((child, idx) => (
             <LayerItem key={idx} obj={child} isSelected={false} onClick={() => {}} depth={depth + 1} />
           ))}
        </div>
      )}
    </div>
  );
};

const ActionButton = ({ label, onClick }) => (
  <button onClick={onClick} className="border border-white/30 px-3 py-1 text-[10px] font-bold tracking-widest hover:bg-white hover:text-[#132F4C] transition-colors rounded">
    {label}
  </button>
);

export default RightPanel;