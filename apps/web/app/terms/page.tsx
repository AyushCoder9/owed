import { SitePage } from "../../features/site/page";
import { Two } from "../../features/site/two";
import { titled } from "../../lib/server/lang";

export const generateMetadata = titled({ en: "Terms", hi: "शर्तें" });

const en = (
  <>
    <h1 className="wide h1">Terms</h1>
    <h2>What Owed is</h2>
    <p>
      Owed compares the facts you give it with rules we have checked, and helps you write and track a claim. It is
      information, not legal advice, and we are not a law firm. For a large sum, a court deadline or anything you are
      unsure of, ask a qualified adviser.
    </p>
    <h2>What we can't promise</h2>
    <p>
      Rules change and our reading of one could be wrong. Every answer links to the official text so you can check it.
      We don't promise that a company will pay.
    </p>
    <h2>Your side</h2>
    <p>
      Give true facts. Don't change evidence, claim twice for one event, or use Owed to threaten anyone. You decide what
      to send, and you send it.
    </p>
    <h2>Money</h2>
    <p>
      Owed is free, takes no share of what you get back and never holds your money. We never ask for a card number, a
      PIN or a one-time code. The PayPal feature uses PayPal's test system, so no real money moves.
    </p>
    <h2>The service</h2>
    <p>
      This is an early version on free hosting. It may be slow or briefly unavailable. Keep your own copy of anything
      important. You can export it from Settings.
    </p>
  </>
);
const hi = (
  <>
    <h1 className="wide h1">शर्तें</h1>
    <h2>Owed क्या है</h2>
    <p>
      Owed आपके दिए तथ्यों को हमारे जाँचे हुए नियमों से मिलाता है, और दावा लिखने और उस पर नज़र रखने में मदद करता है। यह जानकारी है, क़ानूनी
      सलाह नहीं, और हम वकील नहीं हैं। बड़ी रकम, अदालत की तारीख़ या कोई शंका हो तो योग्य सलाहकार से पूछें।
    </p>
    <h2>हम क्या वादा नहीं कर सकते</h2>
    <p>
      नियम बदलते हैं और हमारी समझ ग़लत हो सकती है। हर जवाब में आधिकारिक पाठ का लिंक है ताकि आप खुद देख सकें। कंपनी भुगतान करेगी, यह वादा
      हम नहीं करते।
    </p>
    <h2>आपकी ज़िम्मेदारी</h2>
    <p>
      सच्चे तथ्य दें। सबूत न बदलें, एक घटना का दो बार दावा न करें, और किसी को धमकाने के लिए Owed का उपयोग न करें। क्या भेजना है आप तय करते
      हैं, और आप ही भेजते हैं।
    </p>
    <h2>पैसा</h2>
    <p>
      Owed मुफ़्त है, वापस मिली रकम में हिस्सा नहीं लेता और आपका पैसा कभी नहीं रखता। हम कार्ड नंबर, PIN या OTP कभी नहीं माँगते। PayPal
      सुविधा PayPal की परीक्षण प्रणाली पर चलती है, असली पैसा नहीं जाता।
    </p>
    <h2>सेवा</h2>
    <p>
      यह मुफ़्त होस्टिंग पर शुरुआती संस्करण है। कभी धीमा या थोड़ी देर बंद हो सकता है। ज़रूरी चीज़ों की अपनी प्रति रखें। सेटिंग्स से निर्यात कर सकते
      हैं।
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
