const { GoogleGenAI } = require('@google/genai');
const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function run() {
    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: "Hi",
            config: {
                systemInstruction: "You are a helpful assistant.",
            }
        });
        console.log("Success:", response.text);
    } catch(e) {
        console.error("Error:", e);
    }
}
run();
