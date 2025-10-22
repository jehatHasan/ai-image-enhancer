import { GoogleGenAI, Modality } from "@google/genai";

const callGeminiModel = async (base64Image: string, mimeType: string, prompt: string): Promise<string> => {
  try {
    // Fix: Use process.env.API_KEY as per the guidelines to get the API key. This resolves the TypeScript error.
    const apiKey = process.env.API_KEY;
    if (!apiKey) {
        throw new Error("مفتاح Gemini API غير موجود. تأكد من إعداده في متغيرات البيئة.");
    }

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
        model: 'gemini-2.5-flash-image',
        contents: {
            parts: [
                {
                    inlineData: {
                        data: base64Image,
                        mimeType: mimeType,
                    },
                },
                {
                    text: prompt
                },
            ],
        },
        config: {
            responseModalities: [Modality.IMAGE],
        },
    });

    const candidate = response.candidates?.[0];

    if (!candidate) {
      const blockReason = response.promptFeedback?.blockReason;
      if (blockReason) {
        throw new Error(`تم حظر الطلب من Gemini. السبب: ${blockReason}.`);
      }
      throw new Error("لم يرجع Gemini أي نتائج. قد يكون الطلب قد تم حظره.");
    }
    
    if (!candidate.content || !candidate.content.parts || candidate.content.parts.length === 0) {
      const finishReason = candidate.finishReason;
      if (finishReason && finishReason !== 'STOP') {
        throw new Error(`فشل Gemini في إنشاء صورة. السبب: ${finishReason}`);
      }
      throw new Error("فشل في إنشاء الصورة، لم يتم العثور على محتوى في استجابة Gemini.");
    }

    const imagePart = candidate.content.parts.find(part => part.inlineData);

    if (imagePart && imagePart.inlineData) {
      const base64ImageBytes: string = imagePart.inlineData.data;
      return `data:${imagePart.inlineData.mimeType};base64,${base64ImageBytes}`;
    }

    throw new Error("لم يتم العثور على صورة في استجابة Gemini.");

  } catch (error) {
    console.error("Error calling Gemini model:", error);
     if (error instanceof Error) {
        if (error.message.includes('API key not valid')) {
            throw new Error('مفتاح Gemini API المقدم غير صالح. يرجى التحقق من المفتاح في إعدادات الخادم.');
        }
        throw error;
    }
    throw new Error("حدث خطأ غير متوقع أثناء معالجة الصورة مع Gemini.");
  }
};


export const enhanceWithGemini = async (base64Image: string, mimeType: string): Promise<string> => {
  const prompt = `Act as a world-class digital photo restoration expert. Your task is to enhance the provided image with extreme precision. The goal is to increase its resolution, clarity, and detail to a professional level **without altering the identity or core features of the subject(s) in any way.**

**Core Directives (Absolutely Mandatory):**

1.  **Strict Likeness Preservation (Top Priority):** The final image must be **unmistakably the same person**. Do **NOT** change their facial structure, eye shape, nose, mouth, or any unique identifying features. You are enhancing the photo, not creating a different person. Any deviation from the original likeness is a failure.
2.  **Detail Enhancement, Not Recreation:** Instead of creating a new image from scratch, you must work with the existing pixels as a reference. Sharpen blurry details, restore lost textures, and clarify the image.
    *   **Skin:** Add realistic texture and detail. Correct blemishes or noise, but do not change the fundamental skin tone or features.
    *   **Eyes:** Make them sharp and clear. Define eyelashes and add natural reflections, but do not change their shape or color.
    *   **Hair:** Render individual strands to eliminate blur, but maintain the original hairstyle and color.
3.  **Resolution and Clarity Boost:** The primary goal is to make the image look like it was taken with a much better camera. Remove all digital noise, compression artifacts, and blurriness. The final output should be crisp and high-resolution.
4.  **Natural Lighting Correction:** Subtly improve the lighting to be more balanced and professional, but do not drastically change the original lighting's mood or direction.

Your final output must be a super-sharp, high-quality version of the original photograph, preserving the subject's exact identity.`;
  return callGeminiModel(base64Image, mimeType, prompt);
};


export const colorizeWithGemini = async (base64Image: string, mimeType: string): Promise<string> => {
    const prompt = `You are a master studio photographer and professional retoucher. Your task is to analyze and perfect the lighting and color of this photograph as if you were preparing it for a high-end magazine cover. This is not a simple filter; it's an intelligent, adaptive process.

**Your Process:**

1.  **Analyze First:** Before making any changes, critically analyze the existing lighting on the subject. Identify areas that are too bright (overexposed highlights) or too dark (crushed shadows).

2.  **Intelligent Light Correction (The Core Task):**
    *   **Balance and Harmony:** Your primary goal is to achieve perfect lighting balance. If the image has excessive light in some areas, you must intelligently reduce the highlights to recover detail and prevent a washed-out look. Conversely, if parts of the image are too dark, gently lift the shadows to reveal detail without introducing noise.
    *   **Symmetrical Studio Lighting:** Remodel the light to simulate a professional studio with multiple diffused light sources (like large softboxes). The lighting on the subject's face must be exquisitely balanced and symmetrical. The left and right sides of the face should receive a similar quality and quantity of light, eliminating harsh, one-sided shadows and creating a flattering, three-dimensional look.

3.  **Professional Color Grading:**
    *   **Neutral White Balance:** Establish a perfectly neutral white balance. Eradicate any unnatural color casts (e.g., yellow, blue, magenta).
    *   **Rich, Realistic Tones:** Enhance colors to be rich and true-to-life. Skin tones must be rendered with supreme accuracy and look healthy and natural under the new studio lighting. Avoid oversaturation.

4.  **Final Polish:**
    *   Apply a subtle touch of clarity and contrast to make the final image pop, ensuring it looks crisp and professional without appearing artificial.

**Crucial Constraint:**
*   You are a retoucher, not a plastic surgeon. Do **NOT** alter the subject's physical features, facial structure, hair, or the background. Your job is exclusively focused on perfecting light and color. The output must be the same person and scene, just viewed under perfect studio conditions.`;
    return callGeminiModel(base64Image, mimeType, prompt);
};

export const removeBackgroundWithGemini = async (base64Image: string, mimeType: string): Promise<string> => {
    const prompt = `Your task is to act as a precision image editor.
1.  **Identify the primary subject(s)** in the photograph, which will likely be a person or people.
2.  **Create a perfect, clean cutout** of the subject(s). The edges must be sharp and precise, especially around fine details like hair.
3.  **Completely remove the original background.**
4.  **Replace the background with a solid, uniform, pure white color (#FFFFFF).**
5.  **Crucially, do NOT alter the subject in any way.** Their appearance, colors, lighting, and details must remain identical to the input image. You are only changing the background.

The final output should be the original subject(s) on a perfectly white background.`;
    return callGeminiModel(base64Image, mimeType, prompt);
};