import React, { useState, useRef, useEffect } from 'react';

interface ImageMagnifierProps {
    src: string;
    alt: string;
    zoomLevel?: number;
    magnifierWidth?: number;
    magnifierHeight?: number;
}

const ImageMagnifier: React.FC<ImageMagnifierProps> = ({
    src,
    alt,
    zoomLevel = 1.25, // تم تقليل مستوى التكبير بشكل إضافي ليكون أكثر اعتدالًا
    magnifierWidth = 160,
    magnifierHeight = 160,
}) => {
    const [magnifierStyle, setMagnifierStyle] = useState<React.CSSProperties>({ display: 'none' });
    const [isImageLoaded, setIsImageLoaded] = useState(false);
    const imgRef = useRef<HTMLImageElement>(null);

    // إعادة تعيين حالة التحميل عند تغيير مصدر الصورة لضمان تحديث الأبعاد بشكل صحيح
    useEffect(() => {
        setIsImageLoaded(false);
    }, [src]);

    const handleImageLoad = () => {
        setIsImageLoaded(true);
    };

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        // لا تقم بتشغيل المنطق إلا إذا تم تحميل الصورة الحالية بالكامل
        if (!imgRef.current || !isImageLoaded) return;

        const img = imgRef.current;
        const { naturalWidth, naturalHeight } = img;
        const rect = img.getBoundingClientRect();

        // منع الحسابات الخاطئة إذا لم يتم عرض الصورة أو تحميل أبعادها بعد
        if (naturalWidth === 0 || rect.width === 0) {
            setMagnifierStyle({ display: 'none' });
            return;
        }

        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        // إخفاء المكبر إذا كان المؤشر خارج حدود الصورة
        if (x < 0 || x > rect.width || y < 0 || y > rect.height) {
            if (magnifierStyle.display !== 'none') {
                 setMagnifierStyle({ display: 'none' });
            }
            return;
        }

        const scaleX = naturalWidth / rect.width;
        const scaleY = naturalHeight / rect.height;

        const backgroundPosX = -x * scaleX * zoomLevel + magnifierWidth / 2;
        const backgroundPosY = -y * scaleY * zoomLevel + magnifierHeight / 2;

        setMagnifierStyle({
            display: 'block',
            position: 'absolute',
            left: `${x - magnifierWidth / 2}px`,
            top: `${y - magnifierHeight / 2}px`,
            pointerEvents: 'none',
            height: `${magnifierHeight}px`,
            width: `${magnifierWidth}px`,
            backgroundImage: `url('${src}')`,
            backgroundRepeat: 'no-repeat',
            backgroundSize: `${naturalWidth * zoomLevel}px ${naturalHeight * zoomLevel}px`,
            backgroundPosition: `${backgroundPosX}px ${backgroundPosY}px`,
            border: '3px solid #06b6d4', // cyan-500
            borderRadius: '100%',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.2)',
            zIndex: 50,
            backgroundColor: '#fff', // Fallback color
        });
    };
    
    const handleMouseLeave = () => {
        setMagnifierStyle({ display: 'none' });
    };

    return (
        <div
            className="relative w-full h-full flex items-center justify-center overflow-hidden"
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
        >
            <img
                ref={imgRef}
                src={src}
                alt={alt}
                className="object-contain w-auto h-auto max-w-full max-h-full cursor-crosshair"
                onLoad={handleImageLoad}
                style={{ visibility: isImageLoaded ? 'visible' : 'hidden' }}
            />
             {!isImageLoaded && (
                 <div className="absolute w-6 h-6 border-4 border-dashed rounded-full animate-spin border-cyan-500"></div>
            )}
            <div
                style={magnifierStyle}
                aria-hidden="true"
                role="presentation"
            />
        </div>
    );
};

export default ImageMagnifier;