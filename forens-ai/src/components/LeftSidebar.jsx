import React from 'react';
import { User, Scissors, Eye, MousePointer2, Smile, AlignCenterVertical, Grid } from 'lucide-react';

const categories = [
  { id: 'head', label: 'Head', icon: <User /> },
  { id: 'hair', label: 'Hair', icon: <Scissors /> },
  { id: 'eyes', label: 'Eyes', icon: <Eye /> },
  { id: 'eyebrows', label: 'Eyebrows', icon: <AlignCenterVertical /> }, // Approx icon
  { id: 'nose', label: 'Nose', icon: <MousePointer2 /> }, // Approx icon
  { id: 'lips', label: 'Lips', icon: <Smile /> },
  { id: 'mustache', label: 'Mustache', icon: <AlignCenterVertical className="rotate-900" /> }, 
  { id: 'more', label: 'More', icon: <Grid /> },
];

const LeftSidebar = ({ activeCategory, setActiveCategory }) => {
  return (
    <div className="w-24 bg-[#132F4C] flex flex-col items-center py-4 space-y-2 h-full text-white overflow-y-auto">
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => setActiveCategory(cat.id)}
          className={`flex flex-col items-center justify-center w-full py-4 hover:bg-blue-800 transition-colors ${
            activeCategory === cat.id ? 'bg-blue-800 border-l-4 border-white' : ''
          }`}
        >
          <div className="mb-1">{cat.icon}</div>
          <span className="text-xs font-light">{cat.label}</span>
        </button>
      ))}
    </div>
  );
};

export default LeftSidebar;