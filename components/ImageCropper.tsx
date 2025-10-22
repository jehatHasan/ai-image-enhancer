import React, { useState, useRef } from 'react';
import ReactCrop, { centerCrop, makeAspectCrop, type Crop, type PixelCrop } from 'react-image-crop';

interface ImageCropperProps {
    src: string;
    onCropConfirm: (image: HTMLImageElement, crop: PixelCrop, rotation: number) => void;
    onCancel: () => void;
}

const aspectRatios = [
    { label: 'حر', value: undefined },
    { label: '1:1', value: 1 / 1 },
    { label: '16:9', value: 16 / 9 },
    { label: '9:16', value: 9 / 16 },
    { label: '4:3', value: 4 / 3 },
    { label: '3:4', value: 3 / 4 },
];

const ImageCropper: React.FC<ImageCropperProps> = ({ src, onCropConfirm, onCancel }) => {
    const [crop, setCrop] = useState<Crop>();
    const [completedCrop, setCompletedCrop] = useState<PixelCrop>();
    const [aspect, setAspect] = useState<number | undefined>();
    const [rotation, setRotation] = useState(0);
    const imgRef = useRef<HTMLImageElement>(null);

    function onImageLoad(e: React.SyntheticEvent<HTMLImageElement>) {
        const { width, height } = e.currentTarget;
        const newCrop = centerCrop(
            makeAspectCrop(
                {
                    unit: '%',
                    width: 100,
                },
                undefined,
                width,
                height
            ),
            width,
            height
        );
        setCrop(newCrop);
        setAspect(undefined);
        setRotation(0);
    }

    const handleAspectChange = (newAspect: number | undefined) => {
        setAspect(newAspect);
        if (imgRef.current) {
            const { width, height } = imgRef.current;
            const newCrop = centerCrop(
                makeAspectCrop(
                    {
                        unit: '%',
                        width: 100,
                    },
                    newAspect,
                    width,
                    height
                ),
                width,
                height
            );
            setCrop(newCrop);
        }
    };

    const handleConfirm = () => {
        if (completedCrop?.width && completedCrop?.height && imgRef.current) {
            onCropConfirm(imgRef.current, completedCrop, rotation);
        }
    };

    return (
        <div 
            className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4"
            aria-modal="true"
            role="dialog"
        >
            <div className="bg-white dark:bg-gray-800 rounded-xl shadow-2xl p-3 border border-gray-200 dark:border-gray-700 max-w-md w-full flex flex-col items-center gap-2 max-h-[95vh] overflow-y-auto">
                 <h2 className="text-lg font-bold text-cyan-600 dark:text-cyan-400">اقتصاص الصورة</h2>
                 <p className="text-gray-600 dark:text-gray-400 text-center text-xs">حدد نسبة العرض إلى الارتفاع، قم بالتدوير، ثم اسحب لتعديل التحديد</p>
                
                <div className="flex flex-wrap justify-center gap-1.5 my-1">
                    {aspectRatios.map(ratio => (
                        <button 
                            key={ratio.label} 
                            onClick={() => handleAspectChange(ratio.value)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors ${
                                aspect === ratio.value 
                                ? 'bg-cyan-500 text-white shadow-lg' 
                                : 'bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-300 dark:hover:bg-gray-600'
                            }`}
                        >
                            {ratio.label}
                        </button>
                    ))}
                </div>

                <div className="flex justify-center my-2 max-h-[40vh] overflow-hidden">
                   <ReactCrop
                        crop={crop}
                        onChange={(_, percentCrop) => setCrop(percentCrop)}
                        onComplete={(c) => setCompletedCrop(c)}
                        aspect={aspect}
                    >
                        <img
                            ref={imgRef}
                            alt="Crop me"
                            src={src}
                            onLoad={onImageLoad}
                            className="ReactCrop__image"
                            style={{ 
                                maxHeight: '35vh',
                                transform: `rotate(${rotation}deg)` 
                            }}
                        />
                    </ReactCrop>
                </div>
                
                <div className="w-full px-4 flex flex-col items-center gap-2 my-2">
                    <label htmlFor="rotation-slider" className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        تدوير الصورة ({rotation}°)
                    </label>
                    <div className="flex items-center gap-2 w-full">
                        <input
                            id="rotation-slider"
                            type="range"
                            min="-45"
                            max="45"
                            step="1"
                            value={rotation}
                            onChange={(e) => setRotation(Number(e.target.value))}
                            className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer dark:bg-gray-700"
                        />
                        <button onClick={() => setRotation(0)} className="p-1 rounded-full hover:bg-gray-200 dark:hover:bg-gray-600" aria-label="إعادة ضبط الدوران">
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-gray-600 dark:text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h5M20 20v-5h-5M4 4l16 16" /></svg>
                        </button>
                    </div>
                </div>

                <div className="flex gap-3 mt-2 w-full justify-center">
                    <button
                        onClick={onCancel}
                        className="px-6 bg-gray-500 hover:bg-gray-600 dark:bg-gray-600 dark:hover:bg-gray-700 text-white font-bold py-1.5 text-sm rounded-lg shadow-md transition-all duration-300"
                    >
                        إلغاء
                    </button>
                    <button
                        onClick={handleConfirm}
                        disabled={!completedCrop?.width || !completedCrop?.height}
                        className="px-6 bg-gradient-to-r from-blue-500 to-cyan-500 hover:from-blue-600 hover:to-cyan-600 text-white font-bold py-1.5 text-sm rounded-lg shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        ✂️ قص الصورة
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ImageCropper;