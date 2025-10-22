import React, { useState, useCallback, useEffect, useRef } from 'react';
import { enhanceWithGemini, colorizeWithGemini, removeBackgroundWithGemini } from './services/geminiService';
import ProcessingIndicator from './components/ProcessingIndicator';
import ImageCropper from './components/ImageCropper';
import type { PixelCrop } from 'react-image-crop';
import ImageMagnifier from './components/ImageMagnifier';

const fileToBase64 = (file: File): Promise<{ base64: string; mimeType: string }> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            const result = reader.result as string;
            const base64 = result.split(',')[1];
            resolve({ base64, mimeType: file.type });
        };
        reader.onerror = (error) => reject(error);
    });
};

const dataURLtoFile = (dataurl: string, filename: string): File => {
    const arr = dataurl.split(',');
    const mimeMatch = arr[0].match(/:(.*?);/);
    if (!mimeMatch) {
        throw new Error('Invalid data URL');
    }
    const mime = mimeMatch[1];
    const bstr = atob(arr[1]);
    let n = bstr.length;
    const u8arr = new Uint8Array(n);
    while (n--) {
        u8arr[n] = bstr.charCodeAt(n);
    }
    return new File([u8arr], filename, { type: mime });
}


const App: React.FC = () => {
    const [originalImageFile, setOriginalImageFile] = useState<File | null>(null);
    const [originalImageUrl, setOriginalImageUrl] = useState<string | null>(null);
    const [enhancedImageUrl, setEnhancedImageUrl] = useState<string | null>(null);
    const [isProcessing, setIsProcessing] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);

    const [showCropper, setShowCropper] = useState<boolean>(false);
    const [cropTarget, setCropTarget] = useState<'original' | 'enhanced' | null>(null);
    const [imageToCrop, setImageToCrop] = useState<string | null>(null);

    const [theme, setTheme] = useState<'light' | 'dark'>(() => {
        if (typeof window !== 'undefined' && localStorage.getItem('theme')) {
            return localStorage.getItem('theme') as 'light' | 'dark';
        }
        if (typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches) {
            return 'dark';
        }
        return 'light';
    });

    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        const root = window.document.documentElement;
        if (theme === 'dark') {
            root.classList.add('dark');
        } else {
            root.classList.remove('dark');
        }
        localStorage.setItem('theme', theme);
    }, [theme]);

    const toggleTheme = () => {
        setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
    };


    const handleApiError = useCallback((e: any) => {
        const errorMessage = e.message || "حدث خطأ ما. الرجاء المحاولة مرة أخرى.";
        setError(errorMessage);
    }, []);

    // Effect to clean up object URLs
    useEffect(() => {
        return () => {
            if (originalImageUrl && originalImageUrl.startsWith('blob:')) {
                URL.revokeObjectURL(originalImageUrl);
            }
            if (enhancedImageUrl && enhancedImageUrl.startsWith('blob:')) {
                URL.revokeObjectURL(enhancedImageUrl);
            }
        };
    }, [originalImageUrl, enhancedImageUrl]);

    const performApiCall = async (apiFunction: () => Promise<string>) => {
        if (isProcessing) return;

        abortControllerRef.current = new AbortController();
        setIsProcessing(true);
        setError(null);

        try {
            const resultUrl = await apiFunction();
            if (abortControllerRef.current?.signal.aborted) {
                console.log("Operation cancelled by user.");
                setError("تم إلغاء العملية.");
                return;
            }

            if (enhancedImageUrl && enhancedImageUrl.startsWith('blob:')) {
                URL.revokeObjectURL(enhancedImageUrl);
            }
            setEnhancedImageUrl(resultUrl);
        } catch (e: any) {
            if (e.name !== 'AbortError') {
                handleApiError(e);
            } else {
                setError("تم إلغاء العملية.");
            }
        } finally {
            setIsProcessing(false);
            abortControllerRef.current = null;
        }
    };
    
    const handleEnhance = useCallback(async (fileToEnhance: File) => {
        await performApiCall(async () => {
            const { base64, mimeType } = await fileToBase64(fileToEnhance);
            return await enhanceWithGemini(base64, mimeType);
        });
    }, [performApiCall, enhancedImageUrl]);


    const handleImageUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            if (originalImageUrl) URL.revokeObjectURL(originalImageUrl);
            if (enhancedImageUrl) { // Reset enhanced image
                if(enhancedImageUrl.startsWith('blob:')) URL.revokeObjectURL(enhancedImageUrl);
                setEnhancedImageUrl(null);
            }

            setOriginalImageFile(file);
            setOriginalImageUrl(URL.createObjectURL(file));
            setError(null);
            // Automatically start enhancement
            handleEnhance(file);
        }
    };

    const createApiHandler = useCallback((apiFn: (base64: string, mimeType: string) => Promise<string>) => {
        return async (source: 'original' | 'enhanced') => {
            let fileToProcess: File;
            if (source === 'original' && originalImageFile) {
                fileToProcess = originalImageFile;
            } else if (source === 'enhanced' && enhancedImageUrl) {
                const response = await fetch(enhancedImageUrl);
                const blob = await response.blob();
                fileToProcess = new File([blob], originalImageFile?.name || 'enhanced_image.png', { type: blob.type });
            } else {
                setError("لا توجد صورة مصدر للعمل عليها.");
                return;
            }
            
            await performApiCall(async () => {
                const { base64, mimeType } = await fileToBase64(fileToProcess);
                return await apiFn(base64, mimeType);
            });
        };
    }, [originalImageFile, enhancedImageUrl, performApiCall]);

    const handleColorize = createApiHandler(colorizeWithGemini);
    const handleRemoveBackground = createApiHandler(removeBackgroundWithGemini);

    const handleEnhanceFurther = useCallback(async () => {
        if (!enhancedImageUrl) {
             setError("لا توجد صورة محسنة للعمل عليها.");
             return;
        }
        const response = await fetch(enhancedImageUrl);
        const blob = await response.blob();
        const fileToEnhance = new File([blob], originalImageFile?.name || 'enhanced_image.png', { type: blob.type });
        await handleEnhance(fileToEnhance);
    },[enhancedImageUrl, originalImageFile, handleEnhance]);

    const handleDownload = useCallback((url: string | null, target: 'original' | 'enhanced') => {
        if (!url) return;
        const link = document.createElement('a');
        link.href = url;
        const baseName = originalImageFile?.name.replace(/\.[^/.]+$/, "") || 'image';
        const extension = originalImageFile?.type.split('/')[1] || 'png';
        link.download = `${target}_${baseName}.${extension}`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }, [originalImageFile]);

    const handleOpenCropper = (target: 'original' | 'enhanced') => {
        const url = target === 'original' ? originalImageUrl : enhancedImageUrl;
        if(url) {
            setCropTarget(target);
            setImageToCrop(url);
            setShowCropper(true);
        }
    }
    
    const handleCropConfirm = useCallback(async (image: HTMLImageElement, crop: PixelCrop, rotation: number) => {
        if (!crop.width || !crop.height || !cropTarget) return;
    
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
    
        const scaleX = image.naturalWidth / image.width;
        const scaleY = image.naturalHeight / image.height;
        const cropWidth = crop.width * scaleX;
        const cropHeight = crop.height * scaleY;
    
        canvas.width = cropWidth;
        canvas.height = cropHeight;
    
        // Translate to the crop area top-left, then move origin to the center of the source image for rotation,
        // rotate, move origin back, and then draw the image.
        ctx.translate(-crop.x * scaleX, -crop.y * scaleY);
        ctx.translate(image.naturalWidth / 2, image.naturalHeight / 2);
        ctx.rotate((rotation * Math.PI) / 180);
        ctx.translate(-image.naturalWidth / 2, -image.naturalHeight / 2);
        ctx.drawImage(
            image,
            0,
            0,
            image.naturalWidth,
            image.naturalHeight
        );
        
        const newMimeType = originalImageFile?.type || 'image/png';
        const newUrl = canvas.toDataURL(newMimeType);
        
        setShowCropper(false);

        if (cropTarget === 'original') {
            const newFile = dataURLtoFile(newUrl, originalImageFile?.name || 'cropped.png');
            if (originalImageUrl) URL.revokeObjectURL(originalImageUrl);
            setOriginalImageFile(newFile);
            setOriginalImageUrl(URL.createObjectURL(newFile));
            // Automatically re-enhance the newly cropped original
            handleEnhance(newFile);
        } else if (cropTarget === 'enhanced') {
            if (enhancedImageUrl) {
                 if (enhancedImageUrl.startsWith('blob:')) URL.revokeObjectURL(enhancedImageUrl);
            }
            setEnhancedImageUrl(newUrl);
        }
        setCropTarget(null);

    }, [cropTarget, originalImageFile, originalImageUrl, enhancedImageUrl, handleEnhance]);

    const handleCancelProcessing = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
    };

    const areButtonsDisabled = !originalImageFile || isProcessing;

    const ActionButtons = ({ target }: { target: 'original' | 'enhanced' }) => {
        const url = target === 'original' ? originalImageUrl : enhancedImageUrl;
        
        return (
            <div className="mt-2 w-full flex flex-col gap-2">
                <div className="grid grid-cols-2 gap-2">
                    <button
                        onClick={() => target === 'original' ? handleEnhance(originalImageFile!) : handleEnhanceFurther()}
                        disabled={areButtonsDisabled || (target === 'enhanced' && !enhancedImageUrl)}
                        className="flex-1 flex justify-center items-center gap-2 bg-gradient-to-r from-teal-500 to-green-500 hover:from-teal-600 hover:to-green-600 text-white font-bold py-2 px-3 text-sm rounded-lg shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        {target === 'original' ? '✨ تحسين' : '🚀 تحسين أكثر'}
                    </button>
                    <button
                        onClick={() => handleColorize(target)}
                        disabled={areButtonsDisabled || (target === 'enhanced' && !enhancedImageUrl)}
                        className="flex-1 flex justify-center items-center gap-2 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white font-bold py-2 px-3 text-sm rounded-lg shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        🎨 تلوين
                    </button>
                    <button
                        onClick={() => handleRemoveBackground(target)}
                        disabled={areButtonsDisabled || (target === 'enhanced' && !enhancedImageUrl)}
                        className="flex-1 flex justify-center items-center gap-2 bg-gradient-to-r from-slate-500 to-gray-600 hover:from-slate-600 hover:to-gray-700 text-white font-bold py-2 px-3 text-sm rounded-lg shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        🖼️ مسح الخلفية
                    </button>
                     <button
                        onClick={() => handleOpenCropper(target)}
                        disabled={areButtonsDisabled || !url}
                        className="flex-1 flex justify-center items-center gap-2 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white font-bold py-2 px-3 text-sm rounded-lg shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                        ✂️ اقتصاص
                    </button>
                </div>
                <button
                    onClick={() => handleDownload(url, target)}
                    disabled={isProcessing || !url}
                    className="w-full flex justify-center items-center gap-2 bg-gray-700 hover:bg-gray-800 text-white font-bold py-2 px-3 text-sm rounded-lg shadow-md transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    💾 تنزيل
                </button>
            </div>
        );
    };

    return (
        <div className="min-h-screen bg-gray-100 dark:bg-gray-900 text-gray-800 dark:text-gray-100 flex flex-col items-center p-4 transition-colors duration-300">
            {showCropper && imageToCrop && (
                <ImageCropper
                    src={imageToCrop}
                    onCropConfirm={handleCropConfirm}
                    onCancel={() => setShowCropper(false)}
                />
            )}
            <header className="w-full max-w-4xl text-center mb-4 relative">
                <div className="absolute top-0 left-0">
                    <button
                        onClick={toggleTheme}
                        className="p-2 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-800 dark:text-gray-200 hover:bg-gray-300 dark:hover:bg-gray-600 transition-colors"
                        aria-label="Toggle theme"
                    >
                        {theme === 'light' ? (
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>
                        ) : (
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>
                        )}
                    </button>
                </div>

                <h1 className="text-3xl sm:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-blue-600">
                    محسن جودة الصور بالذكاء الاصطناعي
                </h1>
                <p className="text-gray-500 dark:text-gray-400 mt-1 text-base">
                    حوّل صورك منخفضة الدقة إلى روائع فنية واضحة ونقية
                </p>
            </header>

            <main className="w-full max-w-4xl bg-white/80 dark:bg-gray-800/50 rounded-2xl shadow-2xl p-4 backdrop-blur-sm border border-gray-200 dark:border-gray-700">
                <div className="mb-4 p-4 bg-gray-200/50 dark:bg-gray-900/60 rounded-xl">
                     <label htmlFor="file-upload" className="block text-base font-semibold mb-2 text-cyan-600 dark:text-cyan-300">
                        اختر صورة لبدء التحسين
                    </label>
                    <div className="mt-1 flex justify-center p-4 border-2 border-gray-400 dark:border-gray-600 border-dashed rounded-md">
                        <div className="space-y-1 text-center">
                            <svg className="mx-auto h-10 w-10 text-gray-400 dark:text-gray-500" stroke="currentColor" fill="none" viewBox="0 0 48 48" aria-hidden="true">
                                <path d="M28 8H12a4 4 0 00-4 4v20m32-12v8m0 0v8a4 4 0 01-4 4H12a4 4 0 01-4-4v-4m32-4l-3.172-3.172a4 4 0 00-5.656 0L28 28M8 32l9.172-9.172a4 4 0 015.656 0L28 28m0 0l4 4m4-24h8m-4-4v8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                            </svg>
                            <div className="flex text-sm text-gray-500 dark:text-gray-400">
                                <label htmlFor="file-upload" className="relative cursor-pointer bg-gray-100 dark:bg-gray-800 rounded-md font-medium text-cyan-500 dark:text-cyan-400 hover:text-cyan-400 dark:hover:text-cyan-300 focus-within:outline-none focus-within:ring-2 focus-within:ring-offset-2 focus-within:ring-offset-gray-900 focus-within:ring-cyan-500 px-1">
                                    <span>قم برفع ملف</span>
                                    <input id="file-upload" name="file-upload" type="file" className="sr-only" accept="image/*" onChange={handleImageUpload} />
                                </label>
                                <p className="pr-1">أو اسحبه وأفلته هنا</p>
                            </div>
                            <p className="text-xs text-gray-500 dark:text-gray-500">PNG, JPG, GIF up to 10MB</p>
                        </div>
                    </div>
                </div>

                {error && <p className="text-red-500 dark:text-red-400 text-center bg-red-100 dark:bg-red-900/50 p-2 rounded-lg mb-2 text-sm" onClick={() => setError(null)}>{error}</p>}
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    {/* Original Image Panel */}
                    <div className="flex flex-col items-center">
                        <h3 className="text-lg font-semibold mb-2 text-gray-700 dark:text-gray-300">الصورة الأصلية</h3>
                        <div className="w-full h-64 sm:h-72 bg-gray-200 dark:bg-gray-900/60 rounded-lg flex items-center justify-center border-2 border-gray-300 dark:border-gray-700 relative">
                            {originalImageUrl ? <ImageMagnifier src={originalImageUrl} alt="Original" position="right" /> : <p className="text-gray-500">ارفع صورة لعرضها هنا</p>}
                        </div>
                        <ActionButtons target="original" />
                    </div>
                    {/* Enhanced Image Panel */}
                    <div className="flex flex-col items-center">
                        <h3 className="text-lg font-semibold mb-2 text-gray-700 dark:text-gray-300">الصورة المحسّنة</h3>
                        <div className="w-full h-64 sm:h-72 bg-gray-200 dark:bg-gray-900/60 rounded-lg flex items-center justify-center border-2 border-cyan-500/50 relative">
                            {isProcessing && <ProcessingIndicator onCancel={handleCancelProcessing} />}
                            {!isProcessing && (enhancedImageUrl ? <ImageMagnifier src={enhancedImageUrl} alt="Enhanced" position="left" /> : <p className="text-gray-500">ستظهر النتيجة هنا</p>)}
                        </div>
                         <ActionButtons target="enhanced" />
                    </div>
                </div>
            </main>
        </div>
    );
};

export default App;