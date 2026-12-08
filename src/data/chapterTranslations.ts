import type { LanguageCode } from '../types/hisn';
import { normalizeArabic } from '../utils/arabicText';

interface ChapterTitlePair {
  en: string;
  fr: string;
}

const CHAPTER_TRANSLATIONS_RAW: Record<string, ChapterTitlePair> = {
  'أذكار الصباح والمساء': {
    en: 'Morning & Evening Adhkar',
    fr: 'Invocations du matin et du soir',
  },
  'أذكار النوم': {
    en: 'Adhkar Before Sleep',
    fr: 'Invocations du sommeil',
  },
  'أذكار الاستيقاظ من النوم': {
    en: 'Adhkar Upon Waking Up',
    fr: 'Invocations au réveil',
  },
  'دعاء دخول الخلاء': {
    en: 'Dua Before Entering the Restroom',
    fr: 'Invocation avant d’entrer aux toilettes',
  },
  'دعاء الخروج من الخلاء': {
    en: 'Dua Upon Leaving the Restroom',
    fr: 'Invocation en sortant des toilettes',
  },
  'الذكر قبل الوضوء': {
    en: 'Dhikr Before Ablution (Wudu)',
    fr: 'Invocation avant les ablutions',
  },
  'الذكر بعد الفراغ من الوضوء': {
    en: 'Dhikr After Completing Ablution',
    fr: 'Invocation après les ablutions',
  },
  'الذكر عند الخروج من المنزل': {
    en: 'Dhikr Upon Leaving Home',
    fr: 'Invocation en sortant de la maison',
  },
  'الذكر عند دخول المنزل': {
    en: 'Dhikr Upon Entering Home',
    fr: 'Invocation en entrant à la maison',
  },
  'دعاء الذهاب إلى المسجد': {
    en: 'Dua When Going to the Mosque',
    fr: 'Invocation en se rendant à la mosquée',
  },
  'دعاء دخول المسجد': {
    en: 'Dua Upon Entering the Mosque',
    fr: 'Invocation en entrant à la mosquée',
  },
  'دعاء الخروج من المسجد': {
    en: 'Dua Upon Leaving the Mosque',
    fr: 'Invocation en sortant de la mosquée',
  },
  'أذكار الآذان': {
    en: 'Adhkar Upon Hearing the Adhan',
    fr: 'Invocations lors de l’appel à la prière (Adhan)',
  },
  'دعاء لبس الثوب': {
    en: 'Dua When Wearing a Garment',
    fr: 'Invocation en mettant un vêtement',
  },
  'دعاء لبس الثوب الجديد': {
    en: 'Dua When Wearing a New Garment',
    fr: 'Invocation en mettant un vêtement neuf',
  },
  'الدعاء لمن لبس ثوبا جديدا': {
    en: 'Dua for Someone Wearing a New Garment',
    fr: 'Invocation pour celui qui porte un vêtement neuf',
  },
  'ما يقول إذا وضع ثوبه': {
    en: 'What to Say When Taking Off Clothes',
    fr: 'Ce qu’on dit en retirant ses vêtements',
  },
  'دعاء الاستفتاح': {
    en: 'Opening Supplication of Prayer',
    fr: 'Invocation d’ouverture de la prière',
  },
  'دعاء الركوع': {
    en: 'Dua During Bowing (Ruku)',
    fr: 'Invocation lors de l’inclinaison (Roukou)',
  },
  'دعاء الرفع من الركوع': {
    en: 'Dua Upon Rising From Bowing',
    fr: 'Invocation en se relevant de l’inclinaison',
  },
  'دعاء السجود': {
    en: 'Dua During Prostration (Sujud)',
    fr: 'Invocation lors de la prosternation (Soujoud)',
  },
  'دعاء الجلسة بين السجدتين': {
    en: 'Dua Sitting Between Two Prostrations',
    fr: 'Invocation entre les deux prosternations',
  },
  'دعاء سجود التلاوة': {
    en: 'Dua for Prostration of Recitation',
    fr: 'Invocation de la prosternation de récitation',
  },
  'التشهد': {
    en: 'The Tashahhud in Prayer',
    fr: 'Le Tachahhoud dans la prière',
  },
  'الصلاة على النبي بعد التشهد': {
    en: 'Sending Blessings Upon the Prophet After Tashahhud',
    fr: 'Prière sur le Prophète après le Tachahhoud',
  },
  'الدعاء بعد التشهد الأخير قبل السلام': {
    en: 'Dua After Final Tashahhud Before Salam',
    fr: 'Invocation après le dernier Tachahhoud avant le Salam',
  },
  'الأذكار بعد السلام من الصلاة': {
    en: 'Adhkar After Concluding Prayer',
    fr: 'Invocations après la prière',
  },
  'دعاء صلاة الاستخارة': {
    en: 'Dua for Istikharah (Seeking Guidance)',
    fr: 'Invocation de la prière de consultation (Istikhara)',
  },
  'الدعاء إذا تقلب ليلا': {
    en: 'Dua When Turning Over During Sleep',
    fr: 'Invocation en se retournant la nuit',
  },
  'دعاء الفزع في النوم و من بلي بالوحشة': {
    en: 'Dua for Fear in Sleep or Loneliness',
    fr: 'Invocation en cas d’effroi durant le sommeil',
  },
  'ما يفعل من رأى الرؤيا أو الحلم': {
    en: 'What to Do Upon Having a Good or Bad Dream',
    fr: 'Que faire après un bon ou un mauvais rêve',
  },
  'دعاء قنوت الوتر': {
    en: 'Dua of Qunut in Witr Prayer',
    fr: 'Invocation du Qounout dans la prière du Witr',
  },
  'الذكر عقب السلام من الوتر': {
    en: 'Dhikr After Concluding Witr Prayer',
    fr: 'Invocation après le Salam du Witr',
  },
  'دعاء الهم والحزن': {
    en: 'Dua for Anxiety and Sorrow',
    fr: 'Invocation en cas de souci et de tristesse',
  },
  'دعاء الكرب': {
    en: 'Dua in Times of Distress',
    fr: 'Invocation dans l’angoisse et l’affliction',
  },
  'دعاء لقاء العدو و ذي السلطان': {
    en: 'Dua When Meeting an Enemy or Ruler',
    fr: 'Invocation face à un ennemi ou une autorité',
  },
  'دعاء من خاف ظلم السلطان': {
    en: 'Dua When Fearing Oppression From Authority',
    fr: 'Invocation contre l’injustice d’un dirigeant',
  },
  'الدعاء على العدو': {
    en: 'Dua Against an Enemy',
    fr: 'Invocation contre l’ennemi',
  },
  'ما يقول من خاف قوما': {
    en: 'What to Say When Fearing a People',
    fr: 'Ce qu’on dit lorsqu’on craint un groupe',
  },
  'دعاء من أصابه وسوسة في الإيمان': {
    en: 'Dua When Afflicted With Doubts in Faith',
    fr: 'Invocation contre les murmures dans la foi',
  },
  'دعاء قضاء الدين': {
    en: 'Dua for Settling Debt',
    fr: 'Invocation pour s’acquitter d’une dette',
  },
  'دعاء الوسوسة في الصلاة و القراءة': {
    en: 'Dua Against Distraction in Prayer & Recitation',
    fr: 'Invocation contre les distractions dans la prière',
  },
  'دعاء من استصعب عليه أمر': {
    en: 'Dua When Finding a Matter Difficult',
    fr: 'Invocation lorsqu’une affaire paraît difficile',
  },
  'ما يقول ويفعل من أذنب ذنبا': {
    en: 'What to Say and Do Upon Committing a Sin',
    fr: 'Que dire et faire après avoir commis un péché',
  },
  'دعاء طرد الشيطان و وساوسه': {
    en: 'Dua to Repel Satan and His Whispers',
    fr: 'Invocation pour chasser Satan et ses suggestions',
  },
  'الدعاء حينما يقع ما لا يرضاه أو غلب على أمره': {
    en: 'Dua When Something Unpleasant Happens',
    fr: 'Invocation lorsque survient ce qu’on n’aime pas',
  },
  'تهنئة المولود له وجوابه': {
    en: 'Congratulating New Parents & Their Reply',
    fr: 'Félicitations pour une naissance et réponse',
  },
  'ما يعوذ به الأولاد': {
    en: 'Seeking Protection for Children',
    fr: 'Invocation de protection pour les enfants',
  },
  'الدعاء للمريض في عيادته': {
    en: 'Dua When Visiting the Sick',
    fr: 'Invocation lors de la visite d’un malade',
  },
  'فضل عيادة المريض': {
    en: 'Virtue of Visiting the Sick',
    fr: 'Mérite de la visite au malade',
  },
  'دعاء المريض الذي يئس من حياته': {
    en: 'Dua of a Sick Person Who Lost Hope of Recovery',
    fr: 'Invocation du malade désespérant de guérir',
  },
  'تلقين المحتضر': {
    en: 'Prompting the Dying Person',
    fr: 'Rappel à la personne à l’agonie',
  },
  'دعاء من أصيب بمصيبة': {
    en: 'Dua When Struck by a Calamity',
    fr: 'Invocation de celui qui est touché par une épreuve',
  },
  'الدعاء عند إغماض الميت': {
    en: 'Dua When Closing the Eyes of the Deceased',
    fr: 'Invocation en fermant les yeux du défunt',
  },
  'الدعاء للميت في الصلاة عليه': {
    en: 'Dua for the Deceased in Funeral Prayer',
    fr: 'Invocation pour le défunt lors de la prière funéraire',
  },
  'الدعاء للفرط في الصلاة عليه': {
    en: 'Dua for a Deceased Child in Funeral Prayer',
    fr: 'Invocation pour un enfant défunt lors de la prière',
  },
  'دعاء التعزية': {
    en: 'Dua of Condolence',
    fr: 'Invocation de condoléances',
  },
  'الدعاء عند إدخال الميت القبر': {
    en: 'Dua When Placing the Deceased in the Grave',
    fr: 'Invocation en déposant le défunt dans la tombe',
  },
  'الدعاء بعد دفن الميت': {
    en: 'Dua After Burying the Deceased',
    fr: 'Invocation après l’enterrement du défunt',
  },
  'دعاء زيارة القبور': {
    en: 'Dua When Visiting Graves',
    fr: 'Invocation lors de la visite des tombes',
  },
  'دعاء الريح': {
    en: 'Dua When the Wind Blows',
    fr: 'Invocation lorsque le vent souffle',
  },
  'دعاء الرعد': {
    en: 'Dua Upon Hearing Thunder',
    fr: 'Invocation en entendant le tonnerre',
  },
  'من أدعية الاستسقاء': {
    en: 'Duas Seeking Rain (Istisqa)',
    fr: 'Invocations pour demander la pluie',
  },
  'الدعاء إذا نزل المطر': {
    en: 'Dua When It Rains',
    fr: 'Invocation lorsqu’il pleut',
  },
  'الذكر بعد نزول المطر': {
    en: 'Dhikr After Rainfall',
    fr: 'Invocation après la pluie',
  },
  'من أدعية الاستصحاء': {
    en: 'Duas for Clear Skies After Heavy Rain',
    fr: 'Invocations pour demander l’arrêt de la pluie',
  },
  'دعاء رؤية الهلال': {
    en: 'Dua Upon Sighting the New Crescent Moon',
    fr: 'Invocation à la vue du croissant lunaire',
  },
  'الدعاء عند إفطار الصائم': {
    en: 'Dua Upon Breaking the Fast (Iftar)',
    fr: 'Invocation lors de la rupture du jeûne',
  },
  'الدعاء قبل الطعام': {
    en: 'Dua Before Eating',
    fr: 'Invocation avant de manger',
  },
  'الدعاء عند الفراغ من الطعام': {
    en: 'Dua After Finishing a Meal',
    fr: 'Invocation après avoir mangé',
  },
  'دعاء الضيف لصاحب الطعام': {
    en: 'Dua of the Guest for the Host',
    fr: 'Invocation de l’invité pour son hôte',
  },
  'التعريض بالدعاء لطلب الطعام أو الشراب': {
    en: 'Dua Offered When Hoping for Food or Drink',
    fr: 'Invocation pour demander nourriture ou boisson',
  },
  'الدعاء إذا أفطر عند أهل بيت': {
    en: 'Dua When Breaking Fast at Someone’s Home',
    fr: 'Invocation après avoir rompu le jeûne chez quelqu’un',
  },
  'دعاء الصائم إذا حضر الطعام ولم يفطر': {
    en: 'Dua of a Fasting Person When Food Is Served',
    fr: 'Invocation du jeûneur devant un repas servi',
  },
  'ما يقول الصائم إذا سابه أحد': {
    en: 'What a Fasting Person Says If Insulted',
    fr: 'Réponse du jeûneur si quelqu’un l’insulte',
  },
  'الدعاء عند رؤية باكورة الثمر': {
    en: 'Dua Upon Seeing the First Fruits of Season',
    fr: 'Invocation à la vue des premiers fruits',
  },
  'دعاء العطاس': {
    en: 'Etiquette & Dua Upon Sneezing',
    fr: 'Invocation lors de l’éternuement',
  },
  'ما يقال للكافر إذا عطس فحمد الله': {
    en: 'Reply When a Non-Muslim Sneezes and Praises God',
    fr: 'Réponse au non-musulman qui éternue et loue Dieu',
  },
  'الدعاء للمتزوج': {
    en: 'Dua for the Newlyweds',
    fr: 'Invocation pour les nouveaux mariés',
  },
  'دعاء المتزوج و شراء الدابة': {
    en: 'Dua on Marriage or Buying a Mount/Vehicle',
    fr: 'Invocation lors du mariage ou d’un achat important',
  },
  'الدعاء قبل إتيان الزوجة': {
    en: 'Dua Before Marital Intimacy',
    fr: 'Invocation avant les rapports conjugaux',
  },
  'دعاء الغضب': {
    en: 'Dua When Feeling Angry',
    fr: 'Invocation en cas de colère',
  },
  'دعاء من رأى مبتلى': {
    en: 'Dua Upon Seeing Someone in Affliction',
    fr: 'Invocation en voyant une personne éprouvée',
  },
  'ما يقال في المجلس': {
    en: 'What Is Said in a Gathering',
    fr: 'Ce qu’on dit dans une assemblée',
  },
  'كفارة المجلس': {
    en: 'Expiation Upon Leaving a Gathering',
    fr: 'Expiation de l’assemblée (en la quittant)',
  },
  'الدعاء لمن قال غفر الله لك': {
    en: 'Reply to One Who Says “May God Forgive You”',
    fr: 'Réponse à celui qui dit « Qu’Allah te pardonne »',
  },
  'الدعاء لمن صنع إليك معروفا': {
    en: 'Dua for Someone Who Does You a Favor',
    fr: 'Invocation pour celui qui vous fait un bienfait',
  },
  'ما يعصم الله به من الدجال': {
    en: 'Protection From the Trial of the Dajjal',
    fr: 'Protection contre l’épreuve du Dajjal',
  },
  'الدعاء لمن قال إني أحبك في الله': {
    en: 'Reply to One Who Says “I Love You for God’s Sake”',
    fr: 'Réponse à « Je t’aime pour Allah »',
  },
  'الدعاء لمن عرض عليك ماله': {
    en: 'Dua for One Who Offers You His Wealth',
    fr: 'Invocation pour celui qui vous offre son bien',
  },
  'الدعاء لمن أقرض عند القضاء': {
    en: 'Dua for the Lender When Repaying a Debt',
    fr: 'Invocation pour le créancier lors du remboursement',
  },
  'دعاء الخوف من الشرك': {
    en: 'Dua Out of Fear of Polytheism (Shirk)',
    fr: 'Invocation par crainte de l’association (Chirk)',
  },
  'الدعاء لمن قال بارك الله فيك': {
    en: 'Reply to One Who Says “May God Bless You”',
    fr: 'Réponse à « Qu’Allah te bénisse »',
  },
  'دعاء كراهية الطيرة': {
    en: 'Dua Against Superstition and Bad Omens',
    fr: 'Invocation contre les mauvais présages',
  },
  'دعاء الركوب': {
    en: 'Dua When Mounting a Vehicle or Ride',
    fr: 'Invocation en montant dans un véhicule',
  },
  'دعاء السفر': {
    en: 'Dua for Traveling',
    fr: 'Invocation du voyage',
  },
  'دعاء دخول القرية أو البلدة': {
    en: 'Dua Upon Entering a Town or City',
    fr: 'Invocation en entrant dans une ville ou un village',
  },
  'دعاء دخول السوق': {
    en: 'Dua Upon Entering the Market',
    fr: 'Invocation en entrant au marché',
  },
  'الدعاء إذا تعس المركوب': {
    en: 'Dua When a Vehicle or Mount Stumbles',
    fr: 'Invocation si la monture ou le véhicule trébuche',
  },
  'دعاء المسافر للمقيم': {
    en: 'Dua of the Traveler for Those Staying Behind',
    fr: 'Invocation du voyageur pour ceux qui restent',
  },
  'دعاء المقيم للمسافر': {
    en: 'Dua of the Resident for the Traveler',
    fr: 'Invocation du résident pour le voyageur',
  },
  'التكبير و التسبيح في سير السفر': {
    en: 'Takbir and Tasbih During Travel',
    fr: 'Takbir et Tasbih durant le voyage',
  },
  'دعاء المسافر إذا أسحر': {
    en: 'Dua of the Traveler at Pre-Dawn',
    fr: 'Invocation du voyageur à l’approche de l’aube',
  },
  'الدعاء إذا نزل مترلا في سفر أو غيره': {
    en: 'Dua When Stopping at a Place During Travel',
    fr: 'Invocation en faisant halte durant un voyage',
  },
  'الدعاء إذا نزل منزلا في سفر أو غيره': {
    en: 'Dua When Stopping at a Place During Travel',
    fr: 'Invocation en faisant halte durant un voyage',
  },
  'ذكر الرجوع من السفر': {
    en: 'Dhikr Upon Returning From Travel',
    fr: 'Invocation au retour de voyage',
  },
  'ما يقول من أتاه أمر يسره أو يكرهه': {
    en: 'What to Say When Receiving Good or Bad News',
    fr: 'Que dire face à une bonne ou mauvaise nouvelle',
  },
  'فضل الصلاة على النبي صلى الله عليه و سلم': {
    en: 'Virtue of Sending Blessings Upon the Prophet',
    fr: 'Mérite de la prière sur le Prophète',
  },
  'إفشاء السلام': {
    en: 'Spreading the Greeting of Peace (Salam)',
    fr: 'Propager la salutation de paix (Salam)',
  },
  'كيف يرد السلام على الكافر إذا سلم': {
    en: 'How to Return Greeting to a Non-Muslim',
    fr: 'Comment répondre au salut d’un non-musulman',
  },
  'الدعاء عند سماع صياح الديك ونهيق الحمار': {
    en: 'Dua Upon Hearing a Rooster Crow or Donkey Bray',
    fr: 'Invocation au chant du coq et au braiment de l’âne',
  },
  'دعاء نباح الكلاب بالليل': {
    en: 'Dua Upon Hearing Dogs Barking at Night',
    fr: 'Invocation lors des aboiements de chiens la nuit',
  },
  'الدعاء لمن سببته': {
    en: 'Dua for Someone You Have Insulted',
    fr: 'Invocation pour celui qu’on a offensé',
  },
  'ما يقول المسلم إذا مدح المسلم': {
    en: 'What a Muslim Says When Praising Another',
    fr: 'Ce que dit le musulman en faisant l’éloge d’un frère',
  },
  'ما يقول المسلم إذا زكي': {
    en: 'What a Muslim Says When Praised',
    fr: 'Ce que dit le musulman lorsqu’on fait son éloge',
  },
  'كيف يلبي المحرم في الحج أو العمرة': {
    en: 'The Talbiyah of the Pilgrim in Hajj or Umrah',
    fr: 'La Talbiya du pèlerin lors du Hajj ou de la Omra',
  },
  'التكبير إذا أتى الركن الأسود': {
    en: 'Takbir Upon Reaching the Black Stone',
    fr: 'Takbir en arrivant face à la Pierre Noire',
  },
  'الدعاء بين الركن اليماني والحجر الأسود': {
    en: 'Dua Between the Yemeni Corner and Black Stone',
    fr: 'Invocation entre le Coin Yéménite et la Pierre Noire',
  },
  'دعاء الوقوف على الصفا والمروة': {
    en: 'Dua When Standing Upon Safa and Marwah',
    fr: 'Invocation sur les monts Safa et Marwa',
  },
  'الدعاء يوم عرفة': {
    en: 'Dua on the Day of Arafah',
    fr: 'Invocation le jour d’Arafat',
  },
  'الذكر عند المشعر الحرام': {
    en: 'Dhikr at Al-Mash’ar Al-Haram',
    fr: 'Invocation à Al-Mach’ar Al-Haram',
  },
  'التكبير عند رمي الجمار مع كل حصاة': {
    en: 'Takbir When Throwing Each Pebble at Jamarat',
    fr: 'Takbir à chaque jet de caillou aux stèles (Jamarat)',
  },
  'دعاء التعجب والأمر السار': {
    en: 'Dua of Amazement and Pleasant News',
    fr: 'Invocation d’étonnement et de joie',
  },
  'ما يفعل من أتاه أمر يسره': {
    en: 'What to Do Upon Receiving Pleasing News',
    fr: 'Que faire en recevant une heureuse nouvelle',
  },
  'ما يقول من أحس وجعا في جسده': {
    en: 'What to Say When Feeling Pain in the Body',
    fr: 'Que dire lorsqu’on ressent une douleur corporelle',
  },
  'دعاء من خشي أن يصيب شيئا بعينه': {
    en: 'Dua When Fearing One’s Own Evil Eye',
    fr: 'Invocation par crainte de porter le mauvais œil',
  },
  'ما يقال عند الفزع': {
    en: 'What Is Said When Startled or Afraid',
    fr: 'Ce qu’on dit en cas de frayeur',
  },
  'ما يقول عند الذبح أو النحر': {
    en: 'What to Say When Slaughtering an Animal',
    fr: 'Ce qu’on dit lors du sacrifice rituel',
  },
  'ما يقول لرد كيد مردة الشياطين': {
    en: 'Seeking Refuge From Rebellious Devils',
    fr: 'Protection contre les ruses des démons rebelles',
  },
  'الاستغفار و التوبة': {
    en: 'Seeking Forgiveness & Repentance',
    fr: 'Demande de pardon et repentir (Istighfar)',
  },
  'فضل التسبيح و التحميد، و التهليل، و التكبير': {
    en: 'Virtues of Glorifying & Praising God',
    fr: 'Mérites du Tasbih, Tahmid, Tahlil et Takbir',
  },
  'كيف كان النبي يسبح': {
    en: 'How the Prophet Used to Glorify God',
    fr: 'Comment le Prophète comptait ses glorifications',
  },
  'من أنواع الخير والآداب الجامعة': {
    en: 'Comprehensive Acts of Goodness & Etiquette',
    fr: 'Diverses œuvres de bien et nobles convenances',
  },
};

const NORMALIZED_CHAPTER_TRANSLATIONS: Record<string, ChapterTitlePair> = Object.fromEntries(
  Object.entries(CHAPTER_TRANSLATIONS_RAW).map(([arTitle, pair]) => [
    normalizeArabic(arTitle),
    pair,
  ])
);

export function getTranslatedChapterTitle(
  arabicTitle: string,
  language: LanguageCode
): string {
  if (language === 'ar') return arabicTitle;
  const entry = NORMALIZED_CHAPTER_TRANSLATIONS[normalizeArabic(arabicTitle)];
  if (!entry) return arabicTitle;
  return language === 'en' ? entry.en : entry.fr;
}
