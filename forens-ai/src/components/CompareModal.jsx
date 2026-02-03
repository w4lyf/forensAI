import React, { useState, useEffect, useRef } from 'react';
import { X, ChevronLeft, ChevronRight, CheckCircle, AlertTriangle, Upload, Loader2, Sliders } from 'lucide-react';
import { matchFaceInDatabase } from '../api';

const CompareModal = ({ isOpen, onClose, sketchUrl, matches }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  
  // Local State
  const [activeSketch, setActiveSketch] = useState(sketchUrl);
  const [activeMatches, setActiveMatches] = useState(matches);
  const [isUploading, setIsUploading] = useState(false);
  
  // Opacity Slider State (Default 50%)
  const [overlayOpacity, setOverlayOpacity] = useState(50);
  
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
        setCurrentIndex(0);
        setActiveSketch(sketchUrl);
        setActiveMatches(matches);
        setIsUploading(false);
        setOverlayOpacity(50); 
    }
  }, [isOpen, sketchUrl, matches]);

  if (!isOpen) return null;

  const currentMatch = activeMatches && activeMatches.length > 0 ? activeMatches[currentIndex] : null;

  const nextMatch = () => {
    if (currentIndex < (activeMatches?.length || 0) - 1) setCurrentIndex(prev => prev + 1);
  };

  const prevMatch = () => {
    if (currentIndex > 0) setCurrentIndex(prev => prev - 1);
  };

  const getConfidenceColor = (score) => {
    if (score > 80) return "text-green-500";
    if (score > 50) return "text-yellow-500";
    return "text-red-500";
  };

  const handleTestUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    try {
        setIsUploading(true);
        const objectUrl = URL.createObjectURL(file);
        setActiveSketch(objectUrl);
        
        console.log("Sending upload to forensics...");
        const newMatches = await matchFaceInDatabase(file); 
        
        console.log("Upload Results:", newMatches);
        setActiveMatches(newMatches);
        setCurrentIndex(0);

    } catch (error) {
        console.error("Test Upload Failed:", error);
        alert("Error matching uploaded image. Check backend console.");
    } finally {
        setIsUploading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-gray-900/95 z-[100] flex items-center justify-center backdrop-blur-md p-8">
      
      <div className="bg-gray-800 w-full max-w-7xl h-[85vh] rounded-xl shadow-2xl border border-gray-700 flex flex-col overflow-hidden relative">
        
        {/* Header */}
        <div className="bg-gray-900 p-4 border-b border-gray-700 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
             <div className="h-3 w-3 rounded-full bg-red-500 animate-pulse"></div>
             <h2 className="text-white font-bold tracking-widest uppercase">Forensic Analysis Protocol</h2>
          </div>

          <div className="flex items-center gap-4">
            <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleTestUpload} 
                className="hidden" 
                accept="image/*"
            />
            <button 
                onClick={() => fileInputRef.current.click()}
                disabled={isUploading}
                className="flex items-center gap-2 px-3 py-1 bg-blue-900/50 hover:bg-blue-800 text-blue-200 text-xs rounded border border-blue-700 transition disabled:opacity-50"
            >
                {isUploading ? <Loader2 size={14} className="animate-spin"/> : <Upload size={14} />}
                {isUploading ? "Analyzing..." : "Upload Photo"}
            </button>

            <button onClick={onClose} className="text-gray-400 hover:text-white transition">
                <X size={28} />
            </button>
          </div>
        </div>

        {/* Content Grid */}
        <div className="flex-1 grid grid-cols-3 divide-x divide-gray-700 min-h-0">
          
          {/* COLUMN 1: SUBJECT INPUT */}
          <div className="flex flex-col bg-gray-800/50 h-full">
            <div className="p-4 border-b border-gray-700/50">
              <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider">Subject Input</h3>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center p-6 min-h-0">
                <div className="w-full max-w-[85%] aspect-[3/4] border-2 border-dashed border-gray-600 rounded-lg flex items-center justify-center bg-white relative overflow-hidden">
                   <img src={activeSketch} alt="Subject" className="w-full h-full object-contain" />
                </div>
                <div className="mt-4 text-xs text-gray-500 font-mono text-center">
                  SOURCE: {isUploading ? "UPLOADING..." : "EXTERNAL_INPUT"}<br/>
                  STATUS: {isUploading ? "PROCESSING" : "ANALYZED"}
                </div>
            </div>
          </div>

          {/* COLUMN 2: DATABASE MATCH */}
          <div className="flex flex-col h-full relative">
             <div className="p-4 border-b border-gray-700/50">
               <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider text-center">
                 Database Match ({activeMatches && activeMatches.length > 0 ? currentIndex + 1 : 0} / {activeMatches ? activeMatches.length : 0})
               </h3>
             </div>
             
             <div className="flex-1 flex items-center justify-center p-6 relative min-h-0">
                <button 
                  onClick={prevMatch} 
                  disabled={currentIndex === 0 || !activeMatches?.length}
                  className="absolute left-4 p-2 rounded-full bg-gray-900/50 hover:bg-gray-700 disabled:opacity-0 text-white transition z-10 backdrop-blur-sm"
                >
                  <ChevronLeft size={32} />
                </button>

                <div className="w-full max-w-[85%] aspect-[3/4] border border-gray-600 rounded-lg bg-black flex items-center justify-center relative overflow-hidden shadow-2xl">
                   {currentMatch ? (
                     <>
                        <img 
                          src={`http://localhost:8000/static/${currentMatch.filename}`} 
                          onError={(e) => e.target.src = 'https://via.placeholder.com/300?text=Error+Loading+Image'}
                          alt="Suspect" 
                          className="w-full h-full object-contain" 
                        />
                        <div className="absolute bottom-0 inset-x-0 bg-black/80 text-white text-xs py-2 text-center font-mono border-t border-gray-500 backdrop-blur-sm">
                          ID: {currentMatch.filename}
                        </div>
                     </>
                   ) : (
                     <div className="text-gray-500 text-center px-4">
                        {isUploading ? "Scanning Database..." : "No Matches Found"}<br/>
                     </div>
                   )}
                </div>

                <button 
                  onClick={nextMatch} 
                  disabled={!activeMatches || currentIndex === activeMatches.length - 1}
                  className="absolute right-4 p-2 rounded-full bg-gray-900/50 hover:bg-gray-700 disabled:opacity-0 text-white transition z-10 backdrop-blur-sm"
                >
                  <ChevronRight size={32} />
                </button>
             </div>
          </div>

          {/* COLUMN 3: ANALYSIS & OVERLAY */}
          <div className="flex flex-col bg-gray-800/50 h-full">
            <div className="p-4 border-b border-gray-700/50">
               <h3 className="text-gray-400 text-xs font-bold uppercase tracking-wider">Biometric Analysis</h3>
            </div>
            
            <div className="flex-1 flex flex-col items-center justify-center p-6 min-h-0 space-y-6">
               {currentMatch ? (
                  <>
                    <div className="bg-gray-900 p-6 rounded-lg border border-gray-700 text-center w-full max-w-[85%]">
                       <div className="text-gray-400 text-xs uppercase mb-1">Similarity Index</div>
                       <div className={`text-5xl font-black ${getConfidenceColor(currentMatch.match_confidence)}`}>
                         {currentMatch.match_confidence.toFixed(1)}%
                       </div>
                    </div>

                    <div className="w-full max-w-[85%] flex flex-col items-center">
                        <div className="w-full aspect-[3/4] bg-black rounded-lg border border-gray-600 relative overflow-hidden shadow-lg">
                              {/* Bottom: Database Photo (Fades OUT as slider goes up) */}
                              <img 
                                  src={`http://localhost:8000/static/${currentMatch.filename}`}
                                  className="absolute inset-0 w-full h-full object-cover"
                                  style={{ opacity: (100 - overlayOpacity) / 100 }} 
                              />
                              {/* Top: Input Sketch (Fades IN as slider goes up) */}
                              {/* FIXED: Removed filter invert and mix-blend-screen */}
                              <img 
                                  src={activeSketch} 
                                  className="absolute inset-0 w-full h-full object-cover transition-opacity duration-75"
                                  style={{ opacity: overlayOpacity / 100 }} 
                              />
                        </div>

                        {/* SLIDER CONTROLS */}
                        <div className="w-full mt-4 bg-gray-900 p-3 rounded-lg border border-gray-700">
                            <div className="flex justify-between text-[10px] text-gray-400 uppercase font-bold mb-1">
                                <span>Output (Match)</span>
                                <span>Cross-Fade: {overlayOpacity}%</span>
                                <span>Input (Sketch)</span>
                            </div>
                            <div className="flex items-center gap-3">
                                <Sliders size={14} className="text-gray-500" />
                                <input 
                                    type="range" 
                                    min="0" 
                                    max="100" 
                                    value={overlayOpacity}
                                    onChange={(e) => setOverlayOpacity(e.target.value)}
                                    className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-blue-500 hover:accent-blue-400"
                                />
                            </div>
                        </div>
                    </div>
                  </>
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500 text-sm">
                    {isUploading ? "Calculating..." : "Awaiting Data..."}
                  </div>
                )}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default CompareModal;