import React, { useState } from 'react';
import axios from 'axios';
import { Upload, Image as ImageIcon, Loader2, Axis3D } from 'lucide-react';
import "./App.css"

function App(){
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [loading, setLoading] = useState(false)
  const [embedding, setEmbedding] = useState(null)

  const onFileChange = (e) => {
    const selectedFile = e.target.files[0]
    setFile(selectedFile)
    setPreview(URL.createObjectURL(selectedFile))
  }

  const uploadImage = async () => {
    if(!file) return
    setLoading(true)

    const formData = new FormData()
    formData.append("file",file)
    try{
      const response = await axios.post('http://localhost:8000/api/process/image',formData,{
        responseType: "arraybuffer"
      })

      setEmbedding(response.data)
      alert("AI has analyzed the image! Now you can click to segment (Step 3 coming next).");
    }catch(error){
      console.log("Error uploading image:",error)
    }finally{
      setLoading(false)
    }
  }


  return (
    <div className="min-h-screen bg-slate-900 text-white p-8 flex flex-col items-center">
      <h1 className="text-3xl font-bold mb-8">AI Image Vectorizer</h1>
      
      <div className="bg-slate-800 p-6 rounded-xl shadow-xl w-full max-w-2xl border border-slate-700">
        {!preview ? (
          <label className="flex flex-col items-center justify-center h-64 border-2 border-dashed border-slate-600 rounded-lg cursor-pointer hover:border-blue-500 transition-colors">
            <Upload className="w-12 h-12 mb-2 text-slate-400" />
            <p>Click to upload an image</p>
            <input type="file" className="hidden" onChange={onFileChange} accept="image/*" />
          </label>
        ) : (
          <div className="relative">
            <img src={preview} alt="Preview" className="w-full rounded-lg" />
            <button 
              onClick={() => {setPreview(null); setFile(null); setEmbedding(null);}}
              className="absolute top-2 right-2 bg-red-500 p-1 rounded-full hover:bg-red-600"
            >
              ✕
            </button>
          </div>
        )}

        <button
          onClick={uploadImage}
          disabled={!file || loading || embedding}
          className="w-full mt-4 bg-blue-600 py-3 rounded-lg font-semibold flex items-center justify-center gap-2 hover:bg-blue-700 disabled:bg-slate-700"
        >
          {loading ? <Loader2 className="animate-spin" /> : <ImageIcon size={20} />}
          {embedding ? "Image Analyzed" : "Process with AI"}
        </button>
      </div>
    </div>
  );

}

export default App