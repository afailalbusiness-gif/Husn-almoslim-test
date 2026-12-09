import type { LanguageCode } from '../types/hisn';
import { normalizeArabic } from '../utils/arabicText';
import { ABSOLUTE_ADHKAR_POOL } from './absoluteAdhkar';

type NonArabicLang = Exclude<LanguageCode, 'ar'>;
type MeaningMap = Record<NonArabicLang, string>;

const CORE_DHIKR_MEANINGS_RAW: Record<string, MeaningMap> = {
  // Morning, Evening & General Remembrance
  'بِسْمِ اللَّهِ الَّذِي لَا يَضُرُّ مَعَ اسْمِهِ شَيْءٌ فِي الْأَرْضِ وَلَا فِي السَّمَاءِ وَهُوَ السَّمِيعُ الْعَلِيمُ.': {
    en: 'In the Name of Allah, with Whose Name nothing on earth or in heaven can cause harm, and He is the All-Hearing, All-Knowing.',
    fr: 'Au nom d’Allah, avec le nom Duquel rien sur terre ni dans le ciel ne peut nuire, et Il est l’Audient, l’Omniscient.',
    es: 'En el nombre de Allah, con cuyo nombre nada en la tierra ni en el cielo puede hacer daño; Él es Quien todo lo oye y todo lo sabe.',
    tr: 'İsmiyle yerde ve gökte hiçbir şeyin zarar veremeyeceği Allah’ın adıyla; O her şeyi işiten ve bilendir.',
    ur: 'اللہ کے نام کے ساتھ جس کے نام کی برکت سے زمین و آسمان کی کوئی چیز نقصان نہیں پہنچا سکتی، اور وہ خوب سننے والا اور جاننے والا ہے۔',
    id: 'Dengan nama Allah yang bersama nama-Nya tidak ada sesuatu pun di bumi dan di langit yang dapat membahayakan, dan Dia Maha Mendengar lagi Maha Mengetahui.',
  },
  'رَضِيتُ بِاللَّهِ رَبًّا، وَبِالْإِسْلَامِ دِينًا، وَبِمُحَمَّدٍ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ نَبِيًّا.': {
    en: 'I am pleased with Allah as my Lord, with Islam as my religion, and with Muhammad (peace and blessings be upon him) as my Prophet.',
    fr: 'Je suis satisfait d’Allah comme Seigneur, de l’Islam comme religion et de Mouhammad comme Prophète.',
    es: 'Estoy complacido con Allah como Señor, con el Islam como religión y con Muhammad como Profeta.',
    tr: 'Rab olarak Allah’tan, din olarak İslam’dan ve peygamber olarak Muhammed’den (s.a.v.) razı oldum.',
    ur: 'میں اللہ کے رب ہونے، اسلام کے دین ہونے اور محمد ﷺ کے نبی ہونے پر راضی ہوں۔',
    id: 'Aku ridha Allah sebagai Tuhanku, Islam sebagai agamaku, dan Muhammad sebagai Nabiku.',
  },
  'سُبْحَانَ اللَّهِ وَبِحَمْدِهِ.': {
    en: 'Glory be to Allah and praise Him.',
    fr: 'Gloire et louange à Allah.',
    es: 'Gloria y alabanza a Allah.',
    tr: 'Allah’a hamd ile tesbih ederim.',
    ur: 'اللہ اپنی حمد کے ساتھ پاک ہے۔',
    id: 'Mahasuci Allah dan segala puji bagi-Nya.',
  },
  'أَسْتَغْفِرُ اللَّهَ وَأَتُوبُ إِلَيْهِ.': {
    en: 'I seek Allah’s forgiveness and repent to Him.',
    fr: 'Je demande pardon à Allah et je me repens à Lui.',
    es: 'Pido perdón a Allah y me arrepiento ante Él.',
    tr: 'Allah’tan bağışlanma diler ve O’na tövbe ederim.',
    ur: 'میں اللہ سے معافی مانگتا ہوں اور اسی کی طرف توبہ کرتا ہوں۔',
    id: 'Aku memohon ampun kepada Allah dan bertobat kepada-Nya.',
  },
  'اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.': {
    en: 'O Allah, You are my Lord; there is no deity except You. You created me and I am Your servant, upholding Your covenant and promise as best I can. I seek refuge in You from the evil I have done, acknowledge Your favor upon me, and confess my sin; so forgive me, for none forgives sins except You.',
    fr: 'Ô Allah, Tu es mon Seigneur, nul n’est digne d’être adoré que Toi. Tu m’as créé et je suis Ton serviteur, fidèle à Ton pacte autant que possible. Je cherche refuge auprès de Toi contre le mal que j’ai commis, je reconnais Tes bienfaits et mes péchés ; pardonne-moi car nul ne pardonne les péchés excepté Toi.',
    es: 'Oh Allah, Tú eres mi Señor, no hay divinidad sino Tú. Me creaste y soy Tu siervo, cumpliendo Tu pacto cuanto puedo. Me refugio en Ti del mal que he hecho, reconozco Tu favor y confieso mi pecado; perdóname, pues nadie perdona los pecados excepto Tú.',
    tr: 'Allah’ım! Sen benim Rabbimsin, Senden başka ilah yoktur. Beni Sen yarattın, ben Senin kulunum ve gücüm yettiğince ahdin ve vaadin üzereyim. Yaptıklarımın şerrinden Sana sığınır, nimetini itiraf ve günahımı ikrar ederim; beni bağışla, çünkü günahları ancak Sen bağışlarsın.',
    ur: 'اے اللہ! تو میرا رب ہے، تیرے سوا کوئی معبود نہیں، تو نے مجھے پیدا کیا اور میں تیرا بندہ ہوں، اپنی استطاعت کے مطابق تیرے عہد و وعدے پر قائم ہوں، اپنے کیے کے شر سے تیری پناہ مانگتا ہوں، تیری نعمتوں کا اقرار اور اپنے گناہوں کا اعتراف کرتا ہوں، مجھے بخش دے کیونکہ تیرے سوا کوئی گناہ معاف کرنے والا نہیں۔',
    id: 'Ya Allah, Engkau Tuhanku, tiada tuhan selain Engkau. Engkau menciptakanku dan aku hamba-Mu, berpegang pada janji-Mu semampuku. Aku berlindung kepada-Mu dari keburukan perbuatanku, mengakui nikmat-Mu dan dosaku; ampunilah aku karena tiada yang mengampuni dosa selain Engkau.',
  },
  'حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ عَلَيْهِ تَوَكَّلْتُ وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.': {
    en: 'Allah is sufficient for me; there is no deity except Him. Upon Him I rely, and He is the Lord of the Mighty Throne.',
    fr: 'Allah me suffit, nul n’est digne d’être adoré que Lui ; en Lui je place ma confiance et Il est le Seigneur du Trône immense.',
    es: 'Allah me basta; no hay divinidad sino Él. En Él confío y Él es el Señor del Trono grandioso.',
    tr: 'Allah bana yeter; O’ndan başka ilah yoktur. O’na tevekkül ettim ve O yüce Arş’ın Rabbidir.',
    ur: 'مجھے اللہ کافی ہے، اس کے سوا کوئی معبود نہیں، اسی پر میں نے بھروسہ کیا اور وہی عرشِ عظیم کا مالک ہے۔',
    id: 'Cukuplah Allah bagiku; tiada tuhan selain Dia. Hanya kepada-Nya aku bertawakal, dan Dialah Tuhan pemilik Arsy yang agung.',
  },
  'أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ.': {
    en: 'I seek refuge in the perfect words of Allah from the evil of what He has created.',
    fr: 'Je cherche protection auprès des paroles parfaites d’Allah contre le mal de ce qu’Il a créé.',
    es: 'Me refugio en las palabras perfectas de Allah del mal de lo que ha creado.',
    tr: 'Yarattıklarının şerrinden Allah’ın eksiksiz kelimelerine sığınırım.',
    ur: 'میں اللہ کے کامل کلمات کے ذریعے اس کی مخلوق کے شر سے پناہ مانگتا ہوں۔',
    id: 'Aku berlindung dengan kalimat-kalimat Allah yang sempurna dari kejahatan makhluk yang Dia ciptakan.',
  },
  // Waking & Sleep
  'الْحَمْدُ لِلَّهِ الَّذِي أَحْيَانَا بَعْدَ مَا أَمَاتَنَا وَإِلَيْهِ النُّشُورُ.': {
    en: 'All praise is for Allah who gave us life after having taken it from us, and unto Him is the resurrection.',
    fr: 'Louange à Allah qui nous a rendu la vie après nous avoir fait mourir, et c’est vers Lui la résurrection.',
    es: 'Alabado sea Allah que nos devolvió la vida después de hacernos dormir, y hacia Él es la resurrección.',
    tr: 'Bizi öldürdükten (uyuttuktan) sonra dirilten Allah’a hamd olsun; dönüş O’nadır.',
    ur: 'تمام تعریفیں اللہ کے لیے ہیں جس نے ہمیں موت (نیند) کے بعد زندگی بخشی اور اسی کی طرف لوٹ کر جانا ہے۔',
    id: 'Segala puji bagi Allah yang telah menghidupkan kami kembali setelah mematikan (menidurkan) kami, dan kepada-Nya kami dibangkitkan.',
  },
  'بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا.': {
    en: 'In Your Name, O Allah, I die and I live.',
    fr: 'En Ton nom, ô Allah, je meurs et je vis.',
    es: 'En Tu nombre, oh Allah, muero y vivo.',
    tr: 'Allah’ım, Senin adınla ölür (uyur) ve Senin adınla dirilirim.',
    ur: 'اے اللہ! تیرے ہی نام کے ساتھ میں مرتا ہوں اور زندہ ہوتا ہوں۔',
    id: 'Dengan nama-Mu ya Allah, aku mati dan aku hidup.',
  },
  'سُبْحَانَ اللَّهِ (٣٣) وَالْحَمْدُ لِلَّهِ (٣٣) وَاللَّهُ أَكْبَرُ (٣٤).': {
    en: 'Glory be to Allah (33 times), praise be to Allah (33 times), and Allah is the Greatest (34 times).',
    fr: 'Gloire à Allah (33), louange à Allah (33) et Allah est le Plus Grand (34).',
    es: 'Gloria a Allah (33), alabanza a Allah (33) y Allah es el Más Grande (34).',
    tr: 'Sübhanallah (33), Elhamdülillah (33) ve Allahü Ekber (34).',
    ur: 'سبحان اللہ (33 بار)، الحمدللہ (33 بار) اور اللہ اکبر (34 بار)۔',
    id: 'Subhanallah (33x), Alhamdulillah (33x), dan Allahu Akbar (34x).',
  },
  // Home & Mosque
  'بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى اللَّهِ رَبِّنَا تَوَكَّلْنَا.': {
    en: 'In the Name of Allah we enter, in the Name of Allah we leave, and upon Allah our Lord we rely.',
    fr: 'Au nom d’Allah nous entrons, au nom d’Allah nous sortons, et en Allah notre Seigneur nous plaçons notre confiance.',
    es: 'En el nombre de Allah entramos, en el nombre de Allah salimos y en Allah nuestro Señor confiamos.',
    tr: 'Allah’ın adıyla girdik, Allah’ın adıyla çıktık ve Rabbimiz Allah’a tevekkül ettik.',
    ur: 'اللہ کے نام کے ساتھ ہم داخل ہوئے، اللہ کے نام سے نکلے اور اپنے رب اللہ ہی پر ہم نے بھروسہ کیا۔',
    id: 'Dengan nama Allah kami masuk, dengan nama Allah kami keluar, dan kepada Allah Tuhan kami, kami bertawakal.',
  },
  'بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ.': {
    en: 'In the Name of Allah, I place my trust in Allah; there is no might nor power except through Allah.',
    fr: 'Au nom d’Allah, je place ma confiance en Allah ; il n’y a de force ni de puissance qu’en Allah.',
    es: 'En el nombre de Allah, confío en Allah; no hay poder ni fuerza sino con Allah.',
    tr: 'Allah’ın adıyla, Allah’a tevekkül ettim; güç ve kuvvet ancak Allah iledir.',
    ur: 'اللہ کے نام کے ساتھ، میں نے اللہ پر بھروسہ کیا، اور نیکی کی طاقت و برائی سے بچاؤ کی قوت صرف اللہ ہی کی توفیق سے ہے۔',
    id: 'Dengan nama Allah, aku bertawakal kepada Allah; tiada daya dan upaya melainkan dengan pertolongan Allah.',
  },
  'اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ.': {
    en: 'O Allah, open for me the gates of Your mercy.',
    fr: 'Ô Allah, ouvre-moi les portes de Ta miséricorde.',
    es: 'Oh Allah, ábreme las puertas de Tu misericordia.',
    tr: 'Allah’ım, bana rahmetinin kapılarını aç.',
    ur: 'اے اللہ! میرے لیے اپنی رحمت کے دروازے کھول دے۔',
    id: 'Ya Allah, bukakanlah bagiku pintu-pintu rahmat-Mu.',
  },
  'اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ.': {
    en: 'O Allah, I ask You from Your bounty.',
    fr: 'Ô Allah, je Te demande de Ta grâce.',
    es: 'Oh Allah, Te pido de Tu favor y generosidad.',
    tr: 'Allah’ım, Senden lütfunu dilerim.',
    ur: 'اے اللہ! میں تجھ سے تیرے فضل کا سوال کرتا ہوں۔',
    id: 'Ya Allah, sesungguhnya aku memohon karunia-Mu.',
  },
  // Distress & Anxiety
  'لَا إِلَهَ إِلَّا اللَّهُ الْعَظِيمُ الْحَلِيمُ، لَا إِلَهَ إِلَّا اللَّهُ رَبُّ الْعَرْشِ الْعَظِيمِ، لَا إِلَهَ إِلَّا اللَّهُ رَبُّ السَّمَاوَاتِ وَرَبُّ الْأَرْضِ وَرَبُّ الْعَرْشِ الْكَرِيمِ.': {
    en: 'There is no deity except Allah, the Supreme, the Forbearing. There is no deity except Allah, Lord of the Mighty Throne. There is no deity except Allah, Lord of the heavens, Lord of the earth, and Lord of the Noble Throne.',
    fr: 'Il n’y a de divinité qu’Allah le Tout-Puissant, le Longanime ; Seigneur du Trône immense ; Seigneur des cieux, de la terre et du Noble Trône.',
    es: 'No hay divinidad sino Allah, el Magnífico, el Indulgente; Señor del Trono grandioso; Señor de los cielos, de la tierra y del Noble Trono.',
    tr: 'Yüce ve Halim olan Allah’tan başka ilah yoktur. Büyük Arş’ın Rabbi Allah’tan başka ilah yoktur. Göklerin, yerin ve şerefli Arş’ın Rabbi Allah’tan başka ilah yoktur.',
    ur: 'عظمت و بردباری والے اللہ کے سوا کوئی معبود نہیں، عرشِ عظیم کے رب اللہ کے سوا کوئی معبود نہیں، آسمانوں، زمین اور عرشِ کریم کے رب اللہ کے سوا کوئی معبود نہیں۔',
    id: 'Tiada tuhan selain Allah Yang Maha Agung lagi Maha Penyantun. Tiada tuhan selain Allah Tuhan pemilik Arsy yang agung. Tiada tuhan selain Allah Tuhan langit, bumi, dan Arsy yang mulia.',
  },
  'لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ.': {
    en: 'There is no deity except You; exalted are You! Indeed, I have been among the wrongdoers.',
    fr: 'Il n’y a de divinité que Toi ! Gloire à Toi, j’ai certes été parmi les injustes.',
    es: 'No hay más divinidad que Tú, ¡gloria a Ti! En verdad he sido de los injustos.',
    tr: 'Senden başka ilah yoktur, Seni tüm noksanlıklardan tenzih ederim; gerçekten ben zalimlerden oldum.',
    ur: 'تیرے سوا کوئی معبود نہیں، تو پاک ہے، بے شک میں ہی قصورواروں میں سے تھا۔',
    id: 'Tiada tuhan selain Engkau, Mahasuci Engkau; sungguh aku termasuk orang-orang yang zalim.',
  },
  // Travel & Meal & Daily
  'اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَى رَبِّنَا لَمُنْقَلِبُونَ.': {
    en: 'Allah is the Greatest (3 times). Glory to Him who subjected this to us, for we could not have controlled it ourselves, and surely to our Lord we shall return.',
    fr: 'Allah est le Plus Grand (3 fois). Gloire à Celui qui a mis ceci à notre service alors que nous n’étions pas capables de le dominer, et vers notre Seigneur nous retournerons.',
    es: 'Allah es el Más Grande (3 veces). Gloria a Quien sometió esto a nuestro servicio sin que pudiéramos lograrlo por nosotros mismos, y hacia nuestro Señor volveremos.',
    tr: 'Allah en büyüktür (3 defa). Bunu hizmetimize veren Allah ne yücedir; yoksa bizim buna gücümüz yetmezdi ve şüphesiz Rabbimize döneceğiz.',
    ur: 'اللہ سب سے بڑا ہے (3 بار)۔ پاک ہے وہ ذات جس نے اسے ہمارے تابع کر دیا ورنہ ہم اسے قابو نہ کر سکتے تھے، اور بے شک ہم اپنے رب ہی کی طرف لوٹنے والے ہیں۔',
    id: 'Allah Mahabesar (3x). Mahasuci Allah yang telah menundukkan kendaraan ini bagi kami, padahal kami sebelumnya tidak mampu menguasainya, dan sesungguhnya kepada Tuhan kamilah kami akan kembali.',
  },
  'بِسْمِ اللَّهِ.': {
    en: 'In the Name of Allah.',
    fr: 'Au nom d’Allah.',
    es: 'En el nombre de Allah.',
    tr: 'Allah’ın adıyla.',
    ur: 'اللہ کے نام سے۔',
    id: 'Dengan nama Allah.',
  },
  'الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَذَا، وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ.': {
    en: 'All praise is due to Allah who fed me this and provided it for me without any might or power from myself.',
    fr: 'Louange à Allah qui m’a nourri de ceci et me l’a accordé sans aucune force ni puissance de ma part.',
    es: 'Alabado sea Allah que me dio de comer esto y me lo proveyó sin fuerza ni poder de mi parte.',
    tr: 'Bana hiçbir güç ve kuvvetim olmaksızın bunu yediren ve rızık olarak veren Allah’a hamd olsun.',
    ur: 'تمام تعریفیں اللہ کے لیے ہیں جس نے مجھے یہ کھلایا اور میری کسی طاقت و قوت کے بغیر مجھے یہ عطا فرمایا۔',
    id: 'Segala puji bagi Allah yang telah memberiku makanan ini dan menganugerahkannya kepadaku tanpa daya dan upaya dariku.',
  },
  'غُفْرَانَكَ.': {
    en: 'I seek Your forgiveness (O Allah).',
    fr: 'Je Te demande pardon (ô Allah).',
    es: 'Te pido perdón (oh Allah).',
    tr: 'Allah’ım, affını dilerim.',
    ur: 'اے اللہ! میں تیری بخشش مانگتا ہوں۔',
    id: 'Aku memohon ampunan-Mu (ya Allah).',
  },
  'سُبْحَانَكَ اللَّهُمَّ وَبِحَمْدِكَ، أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا أَنْتَ، أَسْتَغْفِرُكَ وَأَتُوبُ إِلَيْكَ.': {
    en: 'Glory and praise be to You, O Allah; I bear witness that there is no deity except You, I seek Your forgiveness and repent to You.',
    fr: 'Gloire et louange à Toi, ô Allah ; j’atteste qu’il n’y a de divinité que Toi, je Te demande pardon et me repens à Toi.',
    es: 'Gloria y alabanza a Ti, oh Allah; atestiguo que no hay divinidad sino Tú, Te pido perdón y me arrepiento ante Ti.',
    tr: 'Allah’ım Seni hamdinle tesbih ederim; Senden başka ilah olmadığına şahitlik eder, bağışlanma diler ve Sana tövbe ederim.',
    ur: 'اے اللہ! تو اپنی حمد کے ساتھ پاک ہے، میں گواہی دیتا ہوں کہ تیرے سوا کوئی معبود نہیں، تجھ سے معافی مانگتا ہوں اور تیری طرف توبہ کرتا ہوں۔',
    id: 'Mahasuci Engkau ya Allah dengan memuji-Mu; aku bersaksi tiada tuhan selain Engkau, aku memohon ampun dan bertobat kepada-Mu.',
  },
  'أَسْتَغْفِرُ اللَّهَ (ثلاثاً) اللَّهُمَّ أَنْتَ السَّلَامُ، وَمِنْكَ السَّلَامُ، تَبَارَكْتَ يَا ذَا الْجَلَالِ وَالْإِكْرَامِ.': {
    en: 'I seek forgiveness from Allah (3 times). O Allah, You are Peace and from You comes peace; blessed are You, O Possessor of Majesty and Honor.',
    fr: 'Je demande pardon à Allah (3 fois). Ô Allah, Tu es la Paix et de Toi vient la paix ; béni sois-Tu, Détenteur de majesté et de générosité.',
    es: 'Pido perdón a Allah (3 veces). Oh Allah, Tú eres la Paz y de Ti proviene la paz; bendito seas, Poseedor de Majestad y Honor.',
    tr: 'Allah’tan bağışlanma dilerim (3 defa). Allah’ım Sen esenliksin, esenlik Sendendir; ey celal ve ikram sahibi, Sen çok yücesin.',
    ur: 'میں اللہ سے معافی مانگتا ہوں (تین بار)۔ اے اللہ! تو سلامتی والا ہے اور تیری ہی طرف سے سلامتی ہے، تو برکت والا ہے اے عظمت و بزرگی کے مالک۔',
    id: 'Aku memohon ampun kepada Allah (3x). Ya Allah, Engkaulah Sang Pemberi Keselamatan dan dari-Mu keselamatan; Mahaberkah Engkau wahai Pemilik Keagungan dan Kemuliaan.',
  },
  'اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْماً نَافِعاً، وَرِزْقاً طَيِّباً، وَعَمَلاً مُتَقَبَّلاً.': {
    en: 'O Allah, I ask You for beneficial knowledge, pure lawful provision, and accepted deeds.',
    fr: 'Ô Allah, je Te demande une science utile, une subsistance licite et des œuvres acceptées.',
    es: 'Oh Allah, Te pido conocimiento beneficioso, sustento puro y obras aceptadas.',
    tr: 'Allah’ım, Senden faydalı ilim, temiz rızık ve makbul amel dilerim.',
    ur: 'اے اللہ! میں تجھ سے نفع بخش علم، پاکیزہ رزق اور مقبول عمل کا سوال کرتا ہوں۔',
    id: 'Ya Allah, aku memohon kepada-Mu ilmu yang bermanfaat, rezeki yang halal lagi baik, dan amal yang diterima.',
  },
  'اللَّهُمَّ إِنَّكَ عَفُوٌّ تُحِبُّ الْعَفْوَ فَاعْفُ عَنِّي.': {
    en: 'O Allah, You are Pardoning and love to pardon, so pardon me.',
    fr: 'Ô Allah, Tu es Pardonneur et Tu aimes le pardon, alors pardonne-moi.',
    es: 'Oh Allah, Tú eres Indulgente y amas perdonar, así que perdóname.',
    tr: 'Allah’ım, Sen affedicisin, affetmeyi seversin; beni de affet.',
    ur: 'اے اللہ! تو بہت معاف فرمانے والا ہے اور معافی کو پسند فرماتا ہے، پس مجھے معاف فرما دے۔',
    id: 'Ya Allah, sesungguhnya Engkau Maha Pemaaf dan menyukai pemaafan, maka maafkanlah aku.',
  },
};

const NORMALIZED_DHIKR_MEANINGS: Record<string, MeaningMap> = (() => {
  const map: Record<string, MeaningMap> = {};
  for (const [ar, translations] of Object.entries(CORE_DHIKR_MEANINGS_RAW)) {
    map[normalizeArabic(ar).replace(/[.،؛:()]/g, '').trim()] = translations;
  }
  for (const list of Object.values(ABSOLUTE_ADHKAR_POOL)) {
    for (const item of list) {
      map[normalizeArabic(item.text).replace(/[.،؛:()]/g, '').trim()] = item.translations;
    }
  }
  return map;
})();

const CATEGORY_MEANING_FALLBACKS: Array<{
  keywords: string[];
  meaning: MeaningMap;
}> = [
  {
    keywords: ['سبحان الله', 'الحمد لله', 'الله اكبر'],
    meaning: {
      en: 'Glorifying and praising Allah Almighty, affirming His greatness and perfection.',
      fr: 'Glorification et louange d’Allah le Très-Haut, affirmant Sa grandeur.',
      es: 'Glorificación y alabanza a Allah Altísimo, afirmando Su grandeza.',
      tr: 'Yüce Allah’ı tesbih, hamd ve tekbir ile yüceltme zikri.',
      ur: 'اللہ تعالیٰ کی تسبیح، حمد اور اس کی عظمت و کبریائی کا بیان۔',
      id: 'Dzikir menyucikan, memuji, dan mengagungkan Allah Yang Mahakuasa.',
    },
  },
  {
    keywords: ['استغفر الله', 'تب علي', 'اغفر لي'],
    meaning: {
      en: 'Seeking Allah’s forgiveness, mercy, and turning back to Him in sincere repentance.',
      fr: 'Demande de pardon et de miséricorde auprès d’Allah dans un repentir sincère.',
      es: 'Petición de perdón y misericordia a Allah con arrepentimiento sincero.',
      tr: 'Allah’tan bağışlanma dileme ve içtenlikle tövbe etme duası.',
      ur: 'اللہ تعالیٰ سے مغفرت، رحمت اور سچی توبہ کی دعا۔',
      id: 'Memohon ampunan, rahmat, dan bertobat dengan tulus kepada Allah.',
    },
  },
  {
    keywords: ['صل على محمد', 'صل وسلم على'],
    meaning: {
      en: 'Sending blessings and peace upon Prophet Muhammad and his noble family.',
      fr: 'Prière et bénédictions sur le Prophète Mouhammad et sa famille.',
      es: 'Envío de bendiciones y paz sobre el Profeta Muhammad y su familia.',
      tr: 'Peygamberimiz Muhammed’e (s.a.v.) ve ailesine salat ve selam getirme.',
      ur: 'نبی کریم محمد ﷺ اور آپ کی آل پر درود و سلام۔',
      id: 'Membaca shalawat dan salam untuk Nabi Muhammad dan keluarganya.',
    },
  },
  {
    keywords: ['اعوذ بالله', 'اعوذ بكلمات الله', 'اعوذ بك من'],
    meaning: {
      en: 'Seeking refuge and protection in Allah from all harm, evil, and affliction.',
      fr: 'Demande de refuge et de protection auprès d’Allah contre tout mal et épreuve.',
      es: 'Búsqueda de refugio y protección en Allah contra todo mal y aflicción.',
      tr: 'Her türlü şer, zarar ve sıkıntıdan Allah’a sığınma duası.',
      ur: 'ہر قسم کے شر، نقصان اور مصیبت سے اللہ کی پناہ طلب کرنے کی دعا۔',
      id: 'Memohon perlindungan kepada Allah dari segala keburukan dan mara bahaya.',
    },
  },
  {
    keywords: ['بسم الله'],
    meaning: {
      en: 'Beginning in the Name of Allah, seeking His blessing, guidance, and protection.',
      fr: 'Commencer au nom d’Allah en recherchant Sa bénédiction et Sa protection.',
      es: 'Comenzar en el nombre de Allah buscando Su bendición y protección.',
      tr: 'Bereket ve korunma dileyerek Allah’ın adıyla başlama zikri.',
      ur: 'اللہ کے نام سے آغاز، اس کی برکت اور حفاظت کی طلب۔',
      id: 'Mengawali dengan nama Allah seraya mengharap berkah dan perlindungan-Nya.',
    },
  },
  {
    keywords: ['لا اله الا الله'],
    meaning: {
      en: 'Affirming the absolute Oneness of Allah — none has the right to be worshipped but Him.',
      fr: 'Attestation de l’unicité absolue d’Allah, Seul digne d’adoration.',
      es: 'Afirmación de la unicidad absoluta de Allah, único digno de adoración.',
      tr: 'Allah’tan başka ilah olmadığını ikrar eden tevhid kelimesi.',
      ur: 'اللہ کی توحیدِ خالص کا اقرار — اس کے سوا کوئی عبادت کے لائق نہیں۔',
      id: 'Penegasan keesaan Allah — tiada yang berhak disembah selain Dia.',
    },
  },
  {
    keywords: ['اللهم'],
    meaning: {
      en: 'Sincere Prophetic supplication calling upon Allah for mercy, guidance, and wellbeing.',
      fr: 'Invocation prophétique sincère implorant la miséricorde et la guidée d’Allah.',
      es: 'Súplica profética sincera pidiendo a Allah misericordia, guía y bienestar.',
      tr: 'Allah’tan rahmet, hidayet ve afiyet niyaz eden nebevi dua.',
      ur: 'اللہ تعالیٰ سے رحمت، ہدایت اور عافیت مانگنے کی مسنون دعا۔',
      id: 'Doa nabawi yang tulus memohon rahmat, petunjuk, dan keselamatan dari Allah.',
    },
  },
];

export function getDhikrMeaning(
  arabicText: string,
  language: LanguageCode
): string | null {
  if (language === 'ar') return null;

  const clean = normalizeArabic(arabicText).replace(/[.،؛:()]/g, '').trim();
  const exact = NORMALIZED_DHIKR_MEANINGS[clean];
  if (exact) {
    return exact[language] ?? exact.en;
  }

  // Try matching partial start (first 45 normalized chars) for variations with minor punctuation/wording
  for (const [key, translations] of Object.entries(NORMALIZED_DHIKR_MEANINGS)) {
    if (key.length > 24 && (clean.startsWith(key.slice(0, 32)) || key.startsWith(clean.slice(0, 32)))) {
      return translations[language] ?? translations.en;
    }
  }

  for (const fallback of CATEGORY_MEANING_FALLBACKS) {
    if (fallback.keywords.some((kw) => clean.includes(normalizeArabic(kw)))) {
      return fallback.meaning[language] ?? fallback.meaning.en;
    }
  }

  return null;
}
