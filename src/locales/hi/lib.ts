/** Hindi translations, keyed by the exact English text passed to t(). */
const hi: Record<string, string> = {
  // tools.ts
  Scan: 'स्कैन',
  Edit: 'एडिट',
  Merge: 'मर्ज',
  Compress: 'कंप्रेस',
  Sign: 'साइन',
  Convert: 'कन्वर्ट',
  Split: 'स्प्लिट',
  'Camera to crisp PDF': 'कैमरे से साफ़ PDF',
  'Annotate & organize pages': 'पेज पर लिखें और व्यवस्थित करें',
  'Combine files into one': 'कई फ़ाइलें एक में जोड़ें',
  'Shrink without the blur': 'साइज़ घटाएँ, क्वालिटी नहीं',
  'Draw, place, done': 'बनाएँ, लगाएँ, हो गया',
  'Word, Excel, photos & more': 'Word, Excel, फ़ोटो और भी बहुत कुछ',
  'Extract any pages': 'कोई भी पेज अलग करें',
  Imported: 'इंपोर्ट किया गया',

  // converters.ts
  'Rich Text': 'रिच टेक्स्ट',
  Text: 'टेक्स्ट',
  'Web page': 'वेब पेज',
  'Code & data': 'कोड और डेटा',
  Images: 'इमेज',
  'Text only': 'सिर्फ़ टेक्स्ट',
  'Text & pictures': 'टेक्स्ट और तस्वीरें',
  "This .doc file couldn't be read. Try saving it as .docx in Word first.":
    'यह .doc फ़ाइल पढ़ी नहीं जा सकी। पहले Word में इसे .docx के रूप में सेव करके देखें।',
  "This doesn't look like a Word 97–2003 document.": 'यह Word 97–2003 डॉक्यूमेंट नहीं लगता।',
  'This Word file uses a very old format (Word 6/95). Save it as .docx and try again.':
    'यह Word फ़ाइल बहुत पुराने फ़ॉर्मैट (Word 6/95) में है। इसे .docx में सेव करके फिर से कोशिश करें।',
  'This document is password-protected.': 'यह डॉक्यूमेंट पासवर्ड से सुरक्षित है।',
  'This Word document is missing its text table.': 'इस Word डॉक्यूमेंट में टेक्स्ट टेबल नहीं है।',
  "This Word document's text couldn't be located.": 'इस Word डॉक्यूमेंट का टेक्स्ट नहीं मिल सका।',
  'No slides found in this presentation.': 'इस प्रेज़ेंटेशन में कोई स्लाइड नहीं मिली।',
  'This OpenDocument file has no text body.': 'इस OpenDocument फ़ाइल में कोई टेक्स्ट नहीं है।',
  "This doesn't look like an RTF file.": 'यह RTF फ़ाइल नहीं लगती।',
  'Images are converted directly.': 'इमेज सीधे कन्वर्ट की जाती हैं।',

  // convert-files.ts
  'The PDF could not be generated.': 'PDF नहीं बन सका।',

  // fs.ts
  'Just now': 'अभी-अभी',
  '{n} min ago': '{n} मिनट पहले',

  // pdf.ts
  "This file couldn't be read as a PDF.": 'यह फ़ाइल PDF के रूप में पढ़ी नहीं जा सकी।',
  'This PDF is password-protected. Unlock it first, then try again.':
    'यह PDF पासवर्ड से सुरक्षित है। पहले इसे अनलॉक करें, फिर कोशिश करें।',
  Light: 'हल्का',
  'Best quality, gentle savings': 'बेहतरीन क्वालिटी, थोड़ी बचत',
  Balanced: 'संतुलित',
  'Recommended for sharing': 'शेयर करने के लिए सबसे अच्छा',
  Extreme: 'ज़्यादा',
  'Smallest file, lower quality': 'सबसे छोटी फ़ाइल, कम क्वालिटी',

  // edit.ts
  "\"{text}\" contains characters the PDF font can't encode. Use Latin letters, digits and common symbols.":
    '"{text}" में ऐसे अक्षर हैं जिन्हें PDF फ़ॉन्ट नहीं दिखा सकता। अंग्रेज़ी अक्षर, अंक और सामान्य चिह्न इस्तेमाल करें।',

  // pickers.ts
  'Couldn\'t open "{name}"': '"{name}" नहीं खुल सकी',
  'Sharing unavailable': 'शेयरिंग उपलब्ध नहीं',
  'Sharing is not supported on this device.': 'इस डिवाइस पर शेयरिंग सपोर्ट नहीं है।',
  'Share PDF': 'PDF शेयर करें',

  // dictation.ts
  'Microphone blocked': 'माइक्रोफ़ोन ब्लॉक है',
  'Allow microphone and speech recognition for 1TapPDF in Settings.':
    'सेटिंग्स में 1TapPDF के लिए माइक्रोफ़ोन और स्पीच रिकग्निशन की अनुमति दें।',
  Cancel: 'रद्द करें',
  'Open Settings': 'सेटिंग्स खोलें',
  'Voice typing stopped': 'वॉइस टाइपिंग रुक गई',
  'Voice typing unavailable': 'वॉइस टाइपिंग उपलब्ध नहीं',
  'This device has no speech recognition service. Install or enable Google speech services and try again.':
    'इस डिवाइस में स्पीच रिकग्निशन सर्विस नहीं है। Google स्पीच सर्विसेज़ इंस्टॉल या चालू करके फिर से कोशिश करें।',
  'Microphone needed': 'माइक्रोफ़ोन चाहिए',
  'Allow microphone access to type by speaking.': 'बोलकर टाइप करने के लिए माइक्रोफ़ोन की अनुमति दें।',

  // library.ts
  'Nothing to save': 'सेव करने के लिए कुछ नहीं है',

  // use-task.ts
  'Something went wrong': 'कुछ गड़बड़ हो गई',
};

export default hi;
