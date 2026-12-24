import Link from "next/link";
import { Feedback } from "../../features/site/feedback";
import { SitePage } from "../../features/site/page";
import { Two } from "../../features/site/two";
import { titled } from "../../lib/server/lang";

export const generateMetadata = titled({ en: "Help", hi: "मदद" });

const en = (
  <>
    <h1 className="wide h1">Help</h1>
    <h2>Start a case</h2>
    <p>
      Open Owed and add one thing: a photo, a PDF, an email, a chat export or a pasted message. You don't need an
      account. If nothing is to hand, pick what happened and answer the questions.
    </p>
    <h2>Export a WhatsApp chat</h2>
    <p>
      Open the chat, tap its name, then Export chat, then Without media. On Android you can share it straight to Owed
      once it's on your home screen. On iPhone, save the file and add it.
    </p>
    <h2>Photos in Hindi and other scripts</h2>
    <p>
      The reader on your device knows Latin letters best. If it can't make out a page, Owed asks whether it may send the
      picture to a model provider. Say no and you can type what the page says.
    </p>
    <h2>Fix a wrong fact</h2>
    <p>
      Tap the value under “The facts we used” and type the right one. The rule is checked again. The old value is kept
      in the case history.
    </p>
    <h2>When it says “We need one more thing”</h2>
    <p>The rule turns on that fact. If you don't know it, say so. We'll tell you what is missing rather than guess.</p>
    <h2>When we have no rule for your country</h2>
    <p>
      Law is covered for India, the EU and the US, for the cases on the <Link href="/rules">Rules page</Link>. Anywhere
      else, Owed can hold a company to what it promised you in writing.
    </p>
    <h2>Send your claim</h2>
    <p>
      Owed never sends anything for you. It opens your mail app, or gives you text for their form, or a script for the
      phone. Then tell Owed you sent it, and the dates start.
    </p>
    <h2>Get reminders</h2>
    <p>
      Turn on alerts in Settings, or copy the calendar address into your calendar app. On iPhone, add Owed to your home
      screen first.
    </p>
    <h2>See your pages on another device</h2>
    <p>
      Pictures of your documents stay on the device you added them from. To open them everywhere, sign in and turn on
      Page backup in Settings before you add them.
    </p>
    <h2>Tell us what went wrong</h2>
  </>
);
const hi = (
  <>
    <h1 className="wide h1">मदद</h1>
    <h2>मामला शुरू करें</h2>
    <p>
      Owed खोलें और एक चीज़ जोड़ें: फ़ोटो, PDF, ईमेल, चैट या चिपकाया हुआ संदेश। खाता ज़रूरी नहीं है। कुछ पास न हो तो बताएँ क्या हुआ और सवालों
      के जवाब दें।
    </p>
    <h2>WhatsApp चैट निकालें</h2>
    <p>
      चैट खोलें, नाम पर टैप करें, फिर Export chat और Without media चुनें। Android पर, Owed होम स्क्रीन पर हो तो चैट सीधे भेज सकते हैं।
      iPhone पर फ़ाइल सहेजकर जोड़ें।
    </p>
    <h2>हिन्दी और दूसरी लिपियों की फ़ोटो</h2>
    <p>
      आपके डिवाइस का रीडर अंग्रेज़ी अक्षर सबसे अच्छे पढ़ता है। पन्ना न पढ़ पाए तो Owed पूछता है कि क्या चित्र ऑनलाइन सेवा को भेजा जाए। मना
      करें तो आप खुद लिख सकते हैं कि पन्ने पर क्या है।
    </p>
    <h2>ग़लत तथ्य सुधारें</h2>
    <p>“जिन तथ्यों का उपयोग हुआ” में मान पर टैप करें और सही मान लिखें। नियम फिर जाँचा जाता है। पुराना मान मामले के इतिहास में रहता है।</p>
    <h2>जब लिखा हो “एक और बात चाहिए”</h2>
    <p>नियम उसी तथ्य पर टिका है। पता न हो तो वही बताएँ। हम अंदाज़ा नहीं लगाते, बताते हैं कि क्या कमी है।</p>
    <h2>जब आपके देश का नियम न हो</h2>
    <p>
      भारत, EU और अमेरिका के क़ानून शामिल हैं, उन मामलों के लिए जो <Link href="/rules">नियम पेज</Link> पर हैं। बाक़ी जगह Owed कंपनी
      को उसके लिखित वादे पर टिका सकता है।
    </p>
    <h2>दावा भेजें</h2>
    <p>
      Owed आपकी ओर से कुछ नहीं भेजता। यह आपका मेल ऐप खोलता है, या उनके फ़ॉर्म के लिए टेक्स्ट देता है, या फ़ोन के लिए बातें। भेजने के बाद Owed
      को बताएँ, तब तारीख़ें शुरू होती हैं।
    </p>
    <h2>याद दिलाना</h2>
    <p>सेटिंग्स में सूचनाएँ चालू करें, या कैलेंडर का पता अपने कैलेंडर ऐप में डालें। iPhone पर पहले Owed को होम स्क्रीन पर जोड़ें।</p>
    <h2>दूसरे डिवाइस पर पन्ने देखें</h2>
    <p>
      दस्तावेज़ों के चित्र उसी डिवाइस पर रहते हैं जिससे जोड़े गए। हर जगह खोलने के लिए साइन इन करें और पन्ने जोड़ने से पहले सेटिंग्स में पन्नों का
      बैकअप चालू करें।
    </p>
    <h2>बताएँ क्या ग़लत हुआ</h2>
  </>
);
export default function Page() {
  return (
    <SitePage prose>
      <Two en={en} hi={hi} />
      <Feedback />
    </SitePage>
  );
}
