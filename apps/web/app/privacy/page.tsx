import { SitePage } from "../../features/site/page";
import { Two } from "../../features/site/two";
import { titled } from "../../lib/server/lang";

export const generateMetadata = titled({ en: "Privacy", hi: "निजता" });

const en = (
  <>
    <h1 className="wide h1">Privacy</h1>
    <p className="lead">Your files stay on your device. We keep the least we can, and you can erase it at any time.</p>
    <h2>What stays with you</h2>
    <p>
      Photos, PDFs and statements are read inside your browser, and the files are kept in that browser only. There are
      three exceptions, and each one needs your say: page backup, reading a picture online, and voice notes.
    </p>
    <h2>What we save</h2>
    <p>
      The text of your documents, the facts, your letters and replies, and your dates. Before saving, card, account, ID,
      phone and email details in documents are masked. This is automatic and can miss things, so check before adding
      something sensitive. What you type into a letter or reply is saved as you wrote it.
    </p>
    <p>
      Cases are encrypted with a key that belongs to your account. A few things are not encrypted, because the service
      needs them: the kind of case, its stage and its next date.
    </p>
    <h2>Page backup</h2>
    <p>
      Off unless you turn it on. We then keep pictures of the pages you add from that point, encrypted with your key, so
      you can open them on another device. These pictures are not masked. Turning backup off erases them.
    </p>
    <h2>Who else handles it</h2>
    <ul>
      <li>Vercel runs the site. Neon stores the encrypted database, in Singapore.</li>
      <li>Upstash wakes us when a reminder is due. It gets a time and nothing about you.</li>
      <li>Your browser's maker delivers alerts. They never name a company or an amount.</li>
      <li>
        Groq runs the models behind writing help, reading help, voice notes and practice questions. It gets the text or
        recording for that task, with the same details masked in documents.
      </li>
      <li>Groq also gets the whole picture if you agree to read a page online. Nothing in a picture can be masked.</li>
      <li>If you forward an email to your Owed address, Resend receives it first.</li>
      <li>If you sign in with Google, Google learns that you use Owed, and we get your name and email address.</li>
    </ul>
    <p>
      We don't sell data, show ads or use tracking cookies. The cookies we set keep you signed in and remember your
      language and theme.
    </p>
    <h2>Shared results</h2>
    <p>
      Off unless you turn it on. We then keep the company, the kind of case, whether they paid and how many days it
      took, with a one-way code in place of your name. A group is shown only once 20 people are in it. These rows can't
      be linked back to you, so they stay if you delete your account.
    </p>
    <h2>Take it or erase it</h2>
    <p>
      Settings has both. Erasing removes your account and every case at once. Provider backups expire on their own
      schedule. Guest cases are erased after 90 days without a visit.
    </p>
  </>
);
const hi = (
  <>
    <h1 className="wide h1">निजता</h1>
    <p className="lead">आपकी फ़ाइलें आपके डिवाइस पर रहती हैं। हम कम से कम रखते हैं, और आप उसे कभी भी मिटा सकते हैं।</p>
    <h2>क्या आपके पास रहता है</h2>
    <p>
      फ़ोटो, PDF और स्टेटमेंट आपके ब्राउज़र में पढ़े जाते हैं और फ़ाइलें उसी ब्राउज़र में रहती हैं। तीन अपवाद हैं, और हर एक आपकी मंज़ूरी से होता है:
      पन्नों का बैकअप, चित्र को ऑनलाइन पढ़ना, और वॉइस नोट।
    </p>
    <h2>हम क्या रखते हैं</h2>
    <p>
      दस्तावेज़ों का टेक्स्ट, तथ्य, आपके पत्र और जवाब, और तारीख़ें। सहेजने से पहले दस्तावेज़ों में कार्ड, खाता, ID, फ़ोन और ईमेल छिपाए जाते हैं। यह
      अपने आप होता है और कुछ छूट सकता है, इसलिए संवेदनशील चीज़ जोड़ने से पहले जाँचें। पत्र या जवाब में आप जो लिखते हैं वह वैसा ही सहेजा जाता है।
    </p>
    <p>
      मामले आपके खाते की अपनी कुंजी से एन्क्रिप्ट होते हैं। मामले का प्रकार, चरण और अगली तारीख़ एन्क्रिप्ट नहीं होते, क्योंकि सेवा को इनकी ज़रूरत
      है।
    </p>
    <h2>पन्नों का बैकअप</h2>
    <p>
      जब तक आप चालू न करें, बंद रहता है। चालू करने पर हम उसके बाद जोड़े गए पन्नों के चित्र आपकी कुंजी से एन्क्रिप्ट करके रखते हैं, ताकि दूसरे
      डिवाइस पर खुलें। इन चित्रों में कुछ छिपाया नहीं जाता। बैकअप बंद करने पर वे मिट जाते हैं।
    </p>
    <h2>और कौन सँभालता है</h2>
    <ul>
      <li>साइट Vercel चलाता है। एन्क्रिप्टेड डेटाबेस Neon के पास सिंगापुर में है।</li>
      <li>याद दिलाने का समय आने पर Upstash हमें जगाता है। उसे केवल समय मिलता है, आपके बारे में कुछ नहीं।</li>
      <li>सूचनाएँ आपके ब्राउज़र की कंपनी पहुँचाती है। उनमें कंपनी का नाम या राशि नहीं होती।</li>
      <li>
        लिखने और पढ़ने में मदद, वॉइस नोट और अभ्यास के सवालों के मॉडल Groq चलाता है। उसे उस काम का टेक्स्ट या रिकॉर्डिंग मिलती है, दस्तावेज़ों
        में वही जानकारी छिपाकर।
      </li>
      <li>पन्ना ऑनलाइन पढ़ने की मंज़ूरी दें तो पूरा चित्र भी Groq को जाता है। चित्र में कुछ छिपाया नहीं जा सकता।</li>
      <li>अपने Owed पते पर ईमेल भेजें तो वह पहले Resend को मिलता है।</li>
      <li>Google से साइन इन करें तो Google को पता चलता है कि आप Owed इस्तेमाल करते हैं, और हमें आपका नाम और ईमेल मिलता है।</li>
    </ul>
    <p>
      हम डेटा नहीं बेचते, विज्ञापन नहीं दिखाते और ट्रैकिंग कुकी नहीं लगाते। हमारी कुकी आपको साइन इन रखती हैं और भाषा व थीम याद रखती हैं।
    </p>
    <h2>साझा नतीजे</h2>
    <p>
      जब तक आप चालू न करें, बंद रहते हैं। चालू करने पर हम कंपनी, मामले का प्रकार, भुगतान हुआ या नहीं, और कितने दिन लगे, यह रखते हैं, नाम की
      जगह एक कोड के साथ। समूह तभी दिखता है जब उसमें 20 लोग हों। ये पंक्तियाँ आपसे जोड़ी नहीं जा सकतीं, इसलिए खाता हटाने पर भी रहती हैं।
    </p>
    <h2>ले जाएँ या मिटाएँ</h2>
    <p>
      दोनों सेटिंग्स में हैं। मिटाने पर खाता और हर मामला तुरंत हट जाता है। सेवा देने वालों के बैकअप अपने समय पर ख़त्म होते हैं। अतिथि के मामले 90
      दिन न आने पर मिट जाते हैं।
    </p>
  </>
);
export default function Page() {
  return (
    <SitePage prose>
      <Two en={en} hi={hi} />
    </SitePage>
  );
}
