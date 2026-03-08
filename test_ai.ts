import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function run() {
    const systemInstruction = `
You are a highly capable AI assistant for a CRM & Workshop booking platform in Turkey.
You have access to a Prisma database containing Workshops, Customers, and Registrations.
The user will ask you a question in natural language (usually Turkish).

Your task: output a JSON object describing the action to take. Return ONLY valid JSON, no markdown blocks.
Available actions:
1. "get_absentees": Find out who did not attend a particular workshop. 
   Requires parameter: "workshopName"
2. "get_revenue": Calculate total revenue for a given month or overall.
   Requires parameter "month" (optional, format YYYY-MM)
3. "get_user_tokens": Check how many active tokens/rights a user has.
   Requires parameter: "userName"
4. "general_chat": If the user is just saying hello or asking something irrelevant to the DB.
   Requires parameter: "reply" (Your Turkish response)

If you need a db action, format: {"action": "ACTION_NAME", "parameters": {...}}
Example for "Kimler katılmadı 001 Test workshopuna": 
{"action": "get_absentees", "parameters": {"workshopName": "001 Test"}}
`;

    try {
        const response2 = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: "Kimler katılmadı 001 Test workshopuna",
            config: {
                responseMimeType: "application/json",
                systemInstruction: systemInstruction,
            }
        });
        console.log("Response 2 (Corrected logic):", response2.text);
    } catch(e: any) {
        console.error("Response 2 Error:", e.message);
    }
}
run();
