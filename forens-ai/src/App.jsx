import React, { useState, useEffect, useRef } from 'react'; // Added useRef
import { Image as FabricImage, PencilBrush, Point } from 'fabric';
import { Download, FileJson, X } from 'lucide-react'; 

import LeftSidebar from './components/LeftSidebar';
import RightPanel from './components/RightPanel';
import CanvasBoard from './components/CanvasBoard';
import EditorToolbar from './components/EditorToolbar';
import AIChatPanel from './components/AIChatPanel';
import CompareModal from './components/CompareModal';
import { matchFaceInDatabase } from './api';

function App() {
  const [activeCategory, setActiveCategory] = useState('eyes');
  const [currentAssets, setCurrentAssets] = useState([]);
  const [canvasInstance, setCanvasInstance] = useState(null);
  const [selectedObject, setSelectedObject] = useState(null);
  const [isAIChatOpen, setIsAIChatOpen] = useState(false);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);
  const [compareResults, setCompareResults] = useState([]);
  const [sketchSnapshot, setSketchSnapshot] = useState(null);
  const [isScissorMode, setIsScissorMode] = useState(false);
  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);

  // NEW: Ref for hidden input
  const fileInputRef = useRef(null);

  useEffect(() => {
    const countMap = { head: 10, eyes: 12, lips: 12, hair: 12, mustache: 12, nose: 12, more: 6, eyebrows: 12 }; 
    const count = countMap[activeCategory] || 0;
    const loadedAssets = [];
    for (let i = 1; i <= count; i++) {
      loadedAssets.push(`/assets/${activeCategory}/${activeCategory}${i}.png`);
    }
    setCurrentAssets(loadedAssets);
  }, [activeCategory]);

  useEffect(() => {
     if (!canvasInstance) return;
     const handlePathCreated = async (e) => {
        if (!isScissorMode) return;
        const path = e.path;
        const pathCommands = path.path;
        if (!pathCommands || pathCommands.length < 3) { canvasInstance.remove(path); return; }
        const startCmd = pathCommands[0];
        const endCmd = pathCommands[pathCommands.length - 1];
        const startPoint = new Point(startCmd[startCmd.length - 2], startCmd[startCmd.length - 1]);
        const endPoint = new Point(endCmd[endCmd.length - 2], endCmd[endCmd.length - 1]);
        if (startPoint.distanceFrom(endPoint) > 50) { canvasInstance.remove(path); return; }
        const objects = canvasInstance.getObjects();
        const activeObj = objects.slice().reverse().find(o => o.visible && (o.type === 'image' || o.type === 'image/jpeg'));
        if (!activeObj) { canvasInstance.remove(path); return; }
        try {
            const cloned = await activeObj.clone();
            path.absolutePositioned = true;
            cloned.clipPath = path;
            const pathRect = path.getBoundingRect();
            const imgRect = activeObj.getBoundingRect();
            const dataURL = cloned.toDataURL({
                left: pathRect.left - imgRect.left,
                top: pathRect.top - imgRect.top,
                width: pathRect.width,
                height: pathRect.height,
                format: 'png'
            });
            const newImg = await FabricImage.fromURL(dataURL);
            newImg.set({
                left: pathRect.left,
                top: pathRect.top,
                name: `${activeObj.name || 'part'}_cutout`,
                perPixelTargetFind: true
            });
            canvasInstance.add(newImg);
            canvasInstance.setActiveObject(newImg);
            canvasInstance.remove(path);
            setIsScissorMode(false);
            canvasInstance.isDrawingMode = false;
            canvasInstance.requestRenderAll();
        } catch (err) { canvasInstance.remove(path); }
     };
     canvasInstance.on('path:created', handlePathCreated);
     return () => { canvasInstance.off('path:created', handlePathCreated); };
  }, [canvasInstance, isScissorMode]);

  const handleAddImage = async (imageUrl) => {
    if (!canvasInstance) return;
    try {
      const img = await FabricImage.fromURL(imageUrl, { crossOrigin: 'anonymous' });
      img.scaleToWidth(200);
      canvasInstance.centerObject(img);
      const count = canvasInstance.getObjects().filter(o => o.name && o.name.startsWith(activeCategory)).length + 1;
      img.set('name', `${activeCategory}_${count}`);
      canvasInstance.add(img);
      canvasInstance.setActiveObject(img);
      canvasInstance.renderAll();
    } catch (error) { console.error(error); }
  };

  const handleReset = () => {
    if (!canvasInstance) return;
    if (window.confirm("Are you sure you want to clear the entire sketch?")) {
      canvasInstance.clear();
      canvasInstance.setBackgroundColor('#ffffff', canvasInstance.renderAll.bind(canvasInstance));
    }
  };

  const toggleScissorMode = () => {
    if (!canvasInstance) return;
    const newState = !isScissorMode;
    setIsScissorMode(newState);
    canvasInstance.isDrawingMode = newState;
    if (newState) {
      if (!canvasInstance.freeDrawingBrush) { canvasInstance.freeDrawingBrush = new PencilBrush(canvasInstance); }
      canvasInstance.freeDrawingBrush.width = 2;
      canvasInstance.freeDrawingBrush.color = 'black';
      canvasInstance.freeDrawingBrush.strokeDashArray = [5, 5];
      canvasInstance.discardActiveObject();
      canvasInstance.requestRenderAll();
    }
  };

  const saveFile = (format) => {
    if (!canvasInstance) return;
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = `forensic_sketch_${timestamp}`;
    let dataStr, exportName;
    if (format === 'png') {
      dataStr = canvasInstance.toDataURL({ format: 'png', quality: 1, multiplier: 2 });
      exportName = `${filename}.png`;
    } else {
      const json = canvasInstance.toJSON();
      dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(json));
      exportName = `${filename}.forensic_sketch`;
    }
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", exportName);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    setIsSaveModalOpen(false);
  };
  
  const handleCompare = async () => {
    if (!canvasInstance) return;
    const userConfirmed = window.confirm("Ready to run forensic matching?");
    if (!userConfirmed) return;
    try {
      const dataURL = canvasInstance.toDataURL({ format: 'png', multiplier: 2 });
      setSketchSnapshot(dataURL);
      const blob = await (await fetch(dataURL)).blob();
      const matches = await matchFaceInDatabase(blob);
      setCompareResults(matches);
      setIsCompareModalOpen(true);
    } catch (error) { alert("Error checking backend."); console.error(error); }
  };

  // --- NEW: OPEN FILE LOGIC ---
  const triggerOpen = () => {
    if (fileInputRef.current) {
        fileInputRef.current.click();
    }
  };

  const handleOpenFile = (event) => {
    const file = event.target.files[0];
    if (!file || !canvasInstance) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const json = JSON.parse(e.target.result);
        await canvasInstance.loadFromJSON(json);
        canvasInstance.requestRenderAll();
        event.target.value = null; // Reset input
      } catch (error) {
        console.error("Error loading project file:", error);
        alert("Failed to load project. Ensure it is a valid .forensic_sketch file.");
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex h-screen w-screen bg-gray-50 overflow-hidden font-sans relative">
      
      {/* Hidden File Input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        style={{ display: 'none' }} 
        accept=".forensic_sketch,.json"
        onChange={handleOpenFile}
      />

      <LeftSidebar activeCategory={activeCategory} setActiveCategory={setActiveCategory} />

      <CompareModal 
        isOpen={isCompareModalOpen}
        onClose={() => setIsCompareModalOpen(false)}
        sketchUrl={sketchSnapshot}
        matches={compareResults}
      />

      <AIChatPanel isOpen={isAIChatOpen} onClose={() => setIsAIChatOpen(false)} canvas={canvasInstance} />

      <div className="relative w-full h-full flex flex-col">
       {(selectedObject || isScissorMode) && (
         <EditorToolbar 
           canvas={canvasInstance} 
           onToggleAI={() => setIsAIChatOpen(!isAIChatOpen)}
           isAIChatOpen={isAIChatOpen}
           onToggleScissor={toggleScissorMode}
           isScissorActive={isScissorMode}
         />
       )}
       <CanvasBoard onCanvasReady={setCanvasInstance} onSelectionChange={setSelectedObject} />
      </div>

      <RightPanel 
        activeCategory={activeCategory} 
        assets={currentAssets} 
        onAssetClick={handleAddImage}
        onSaveClick={() => setIsSaveModalOpen(true)}
        onOpenClick={triggerOpen} // CONNECTED HERE
        onResetClick={handleReset}
        onCompareClick={handleCompare}
        canvas={canvasInstance} 
      />

      {isSaveModalOpen && (
        <div className="fixed inset-0 bg-black/50 z-[100] flex items-center justify-center backdrop-blur-sm">
          <div className="bg-white rounded-lg shadow-2xl p-6 w-96">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-bold text-gray-800">Save Sketch</h3>
              <button onClick={() => setIsSaveModalOpen(false)} className="text-gray-400 hover:text-gray-600"><X size={24} /></button>
            </div>
            <div className="space-y-3">
              <button onClick={() => saveFile('png')} className="w-full flex items-center p-4 border border-gray-200 rounded-lg hover:bg-blue-50 transition group">
                <div className="bg-blue-100 p-2 rounded-full mr-4 group-hover:bg-blue-200"><Download className="text-blue-600" size={24} /></div>
                <div className="text-left"><span className="block font-semibold text-gray-800">Export as Image</span><span className="text-xs text-gray-500">Save as .PNG</span></div>
              </button>
              <button onClick={() => saveFile('json')} className="w-full flex items-center p-4 border border-gray-200 rounded-lg hover:bg-purple-50 transition group">
                <div className="bg-purple-100 p-2 rounded-full mr-4 group-hover:bg-purple-200"><FileJson className="text-purple-600" size={24} /></div>
                <div className="text-left"><span className="block font-semibold text-gray-800">Save Project</span><span className="text-xs text-gray-500">Save as .forensic_sketch</span></div>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;