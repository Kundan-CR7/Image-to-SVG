import React, { useState, useRef } from 'react';
import "./App.css"

function App() {
  const [imageFile, setImageFile] = useState(null);
  const [imageUrl, setImageUrl] = useState(null);
  const [svgPath, setSvgPath] = useState('');
  const [imageDims, setImageDims] = useState({ width: 0, height: 0 });
  const [loading, setLoading] = useState(false);
  
  const [clickCoords, setClickCoords] = useState(null);
  const [markerPos, setMarkerPos] = useState(null);
  
  const imgRef = useRef(null);

  const handleImageUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImageFile(file);
      setImageUrl(URL.createObjectURL(file));
      setSvgPath(''); 
      setClickCoords(null);
      setMarkerPos(null);
    }
  };

  const handleImageClick = (e) => {
    if (!imageFile || !imgRef.current || loading) return;
    
    const rect = imgRef.current.getBoundingClientRect();
    const scaleX = imgRef.current.naturalWidth / rect.width;
    const scaleY = imgRef.current.naturalHeight / rect.height;
    
    const cursorX = e.clientX - rect.left;
    const cursorY = e.clientY - rect.top;

    const x = Math.round(cursorX * scaleX);
    const y = Math.round(cursorY * scaleY);

    setClickCoords({ x, y });
    setMarkerPos({ top: cursorY, left: cursorX });
    setSvgPath(''); 
    
    setImageDims({ 
      width: imgRef.current.naturalWidth, 
      height: imgRef.current.naturalHeight 
    });
  };

  const handleProcessImage = async () => {
    if (!clickCoords || loading) return;

    setLoading(true);
    const formData = new FormData();
    formData.append('file', imageFile);
    formData.append('x', clickCoords.x);
    formData.append('y', clickCoords.y);

    try {
      const response = await fetch('http://localhost:8000/api/process/image', {
        method: 'POST',
        body: formData,
      });
      const data = await response.json();
      
      if (data.status === "success") {
        setSvgPath(data.svg_path);
      }
    } catch (error) {
      console.error("Backend error:", error);
    } finally {
      setLoading(false);
    }
  };

  // NEW: The Download Function
  // UPDATED: The Magic Download Function
  const handleDownloadSVG = async () => {
    if (!svgPath || !imageFile) return;

    // 1. Helper function to turn the image into text (Base64) so it fits in the SVG file
    const fileToBase64 = (file) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result);
      reader.onerror = error => reject(error);
    });

    try {
      // 2. Convert the image
      const base64Image = await fileToBase64(imageFile);

      // 3. Create the SVG. Notice the <defs> and <clipPath>!
      // This tells the SVG to use your AI mask as a cookie cutter over the image.
      const svgContent = `
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${imageDims.width} ${imageDims.height}">
          <defs>
            <clipPath id="ai-cutout">
              <path d="${svgPath}" />
            </clipPath>
          </defs>
          <image 
            href="${base64Image}" 
            width="${imageDims.width}" 
            height="${imageDims.height}" 
            clip-path="url(#ai-cutout)" 
          />
        </svg>
      `;

      // 4. Download it as a file
      const blob = new Blob([svgContent], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);

      const link = document.createElement("a");
      link.href = url;
      link.download = "segmented-photo.svg";
      document.body.appendChild(link);
      link.click();
      
      // Clean up
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

    } catch (error) {
      console.error("Failed to generate SVG with image:", error);
    }
  };

  const handleClear = () => {
    setSvgPath('');
    setClickCoords(null);
    setMarkerPos(null);
  };

  return (
    <div className="min-h-screen bg-gray-900 flex justify-center items-start py-10 px-5 font-sans">
      <div className="bg-gray-800 w-full max-w-4xl rounded-2xl shadow-2xl overflow-hidden p-8 border border-gray-700">
        
        {/* Header Section */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-white mb-2 tracking-tight">Segment Studio</h1>
          <p className="text-gray-400 text-base">Upload an image, target an object, and extract its SVG.</p>
        </div>

        {/* Upload Section */}
        {!imageUrl && (
          <label className="block border-2 border-dashed border-gray-600 rounded-xl p-16 text-center cursor-pointer bg-gray-800 hover:bg-gray-700 transition-colors duration-200">
            <div className="text-gray-300 text-lg">
              <span className="text-4xl text-gray-500 mb-3 block">+</span>
              <strong className="text-white font-medium">Choose an image</strong> to get started
            </div>
            <input 
              type="file" 
              accept="image/*" 
              onChange={handleImageUpload} 
              className="hidden" 
            />
          </label>
        )}

        {/* Workspace Section */}
        {imageUrl && (
          <div className="flex flex-col gap-4">
            
            <div className="flex justify-end">
              <label className="px-4 py-2 bg-gray-700 text-gray-200 rounded-lg text-sm font-semibold cursor-pointer border border-gray-600 hover:bg-gray-600 hover:text-white transition-colors duration-200 shadow-sm">
                Change Image
                <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
              </label>
            </div>

            <div className="relative bg-gray-950 border border-gray-700 rounded-xl overflow-hidden flex justify-center shadow-inner">
              
              <img 
                ref={imgRef}
                src={imageUrl} 
                alt="Workspace" 
                onClick={handleImageClick}
                className={`block max-w-full max-h-[60vh] object-contain transition-opacity duration-300 ${
                  loading ? 'opacity-50 cursor-wait' : 'opacity-100 cursor-crosshair'
                }`}
              />
              
              {markerPos && !svgPath && (
                <div 
                  className="absolute w-4 h-4 bg-purple-500 rounded-full border-2 border-white transform -translate-x-1/2 -translate-y-1/2 pointer-events-none shadow-[0_0_10px_rgba(168,85,247,0.8)] animate-pulse"
                  style={{ top: markerPos.top, left: markerPos.left }}
                />
              )}
              
              {svgPath && !loading && (
                <svg 
                  className="absolute top-0 left-0 w-full h-full pointer-events-none"
                  viewBox={`0 0 ${imageDims.width} ${imageDims.height}`}
                >
                  <path 
                    d={svgPath} 
                    fill="rgba(168, 85, 247, 0.4)" 
                    stroke="#a855f7" 
                    strokeWidth="3" 
                  />
                </svg>
              )}

              {loading && (
                <div className="absolute inset-0 flex justify-center items-center pointer-events-none">
                  <div className="bg-black/80 text-white px-6 py-3 rounded-full text-sm font-semibold shadow-2xl backdrop-blur-md border border-gray-700 animate-pulse">
                    Processing AI Mask...
                  </div>
                </div>
              )}
            </div>

            {/* UPDATED: Dynamic Action Bar */}
            <div className="flex justify-between items-center mt-2 p-4 bg-gray-900 rounded-xl border border-gray-700">
              <div className="text-gray-400 text-sm">
                {!clickCoords && !svgPath && "Click anywhere on the image to select a target object."}
                {clickCoords && !svgPath && <span className="text-green-400">Target locked! Ready to process.</span>}
                {svgPath && <span className="text-purple-400 font-medium">✨ SVG Generated Successfully!</span>}
              </div>
              
              <div className="flex gap-3">
                {svgPath && (
                  <button 
                    onClick={handleClear}
                    className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg text-sm font-semibold transition-colors duration-200"
                  >
                    Clear Target
                  </button>
                )}

                {!svgPath ? (
                  <button 
                    onClick={handleProcessImage}
                    disabled={!clickCoords || loading}
                    className={`px-6 py-2 rounded-lg font-bold transition-all duration-200 ${
                      !clickCoords || loading 
                        ? 'bg-gray-800 text-gray-500 border border-gray-700 cursor-not-allowed' 
                        : 'bg-purple-600 hover:bg-purple-500 text-white shadow-[0_0_15px_rgba(168,85,247,0.5)]'
                    }`}
                  >
                    {loading ? "Processing..." : "Generate SVG"}
                  </button>
                ) : (
                  <button 
                    onClick={handleDownloadSVG}
                    className="px-6 py-2 bg-green-600 hover:bg-green-500 text-white rounded-lg font-bold shadow-[0_0_15px_rgba(34,197,94,0.4)] transition-all duration-200"
                  >
                    Download .SVG File
                  </button>
                )}
              </div>
            </div>

          </div>
        )}

      </div>
    </div>
  );
}

export default App;