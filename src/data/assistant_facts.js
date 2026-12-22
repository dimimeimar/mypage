// Βασικές πληροφορίες για την Ψηφιακή Γραμματεία (βάση γνώσης RAG).
// Γράφονται με λίγα, καθαρά, επαληθευμένα γεγονότα. Ό,τι δεν υπάρχει εδώ ή στα υπόλοιπα data files,
// το bot δεν το ξέρει και παραπέμπει στην επικοινωνία, γι' αυτό ΜΗΝ προσθέτεις τιμές ή υποσχέσεις που δεν ισχύουν.
// Μετά από αλλαγή: node scripts/build-kb.mjs
import { CONTACT_INFO, STATS } from '../constants/routes';

export const assistantFacts = {
  el: {
    who: [
      'Ο Δημήτρης Μεϊμαρίδης είναι ιδιωτικός καθηγητής Πληροφορικής, Μαθηματικών και Φυσικής στη Θεσσαλονίκη. Διδάσκει και Game Development.',
      `Έχει ${STATS.YEARS} χρόνια εμπειρίας, ${STATS.STUDENTS} μαθητές και ${STATS.SUBJECTS} θεματικές ενότητες.`,
      'Τα μαθήματα γίνονται δια ζώσης στη Θεσσαλονίκη ή online με video call, για μαθητές από όλη την Ελλάδα και το εξωτερικό.',
    ],
    contact: [
      `Επικοινωνία με τον Δημήτρη: email ${CONTACT_INFO.EMAIL}, τηλέφωνο, WhatsApp και Viber ${CONTACT_INFO.PHONE}, ή η φόρμα στη σελίδα Επικοινωνία (/contact). Για γρήγορη απάντηση προτείνεται WhatsApp ή Viber.`,
      'Ώρες επικοινωνίας: Δευτέρα έως Κυριακή 9:00 έως 21:00. Η απάντηση έρχεται συνήθως εντός 2 έως 4 ωρών.',
    ],
    gamedev: [
      'Ο Δημήτρης κάνει μαθήματα Game Development και AI για παιδιά και εφήβους (σελίδα /services/game-dev): Roblox Studio με Luau, Unity με C#, Godot με GDScript, 3D σχεδιασμό με Blender και σωστή χρήση εργαλείων AI για κώδικα, εικόνες και 3D μοντέλα.',
      'Ηλικίες για game development: συνήθως από 8 ετών με Roblox Studio, από 10-11 με Godot και από 12 με Unity. Δεν χρειάζεται προηγούμενη εμπειρία. Το παιδί δουλεύει πάνω στο δικό του παιχνίδι και στο τέλος το δημοσιεύει.',
      'Τα μαθήματα game development γίνονται online για παιδιά από την Ελλάδα και το εξωτερικό, στα ελληνικά ή στα αγγλικά, και δια ζώσης στη Θεσσαλονίκη. Οι γονείς μπορούν να παρακολουθούν. Χρειάζεται υπολογιστής Windows ή Mac (το Roblox Studio δεν τρέχει σε tablet ή Chromebook) και όλα τα εργαλεία είναι δωρεάν.',
      'Ο Δημήτρης έχει robotics lab με το ρομπότ Loona. Στη σελίδα Loona Lab (/services/game-dev/loona) τα παιδιά φτιάχνουν με blocks πρόγραμμα για τη Loona, το δοκιμάζουν στην οθόνη και το αποθηκεύουν με το μικρό τους όνομα, χωρίς λογαριασμό, για να το περάσει ο Δημήτρης στο ρομπότ στο μάθημα. Η προσομοίωση είναι τρισδιάστατη (δωμάτιο, Άρης, πόλη νέον), έχει 8 αποστολές με αστέρια, και στο «Δίδαξε το AI» τα παιδιά μαθαίνουν στον υπολογιστή δικά τους σήματα με το χέρι μπροστά στην κάμερα και οδηγούν με αυτά το ρομπότ. Έχει και δύο παιχνίδια για αγγλικά και AI: στο «Loona Says» τα παιδιά ακούν αγγλικές εντολές και τις κάνουν στον αέρα μπροστά στην κάμερα, μόνα ή σε δύο ομάδες, και στο «Mind Reader» η Loona μαντεύει ένα ζώο με ερωτήσεις στα αγγλικά και μετά αλλάζουν ρόλους. Η εικόνα της κάμερας μένει στη συσκευή.',
      'Ο Δημήτρης φτιάχνει και δικά του παιχνίδια σε Unity και Roblox. Μαθήματα game development και vibe coding με AI γίνονται και για ενήλικες.',
    ],
    pricing: [
      'Οι τιμές δεν δημοσιεύονται στο site. Διαφέρουν ανάλογα με το μάθημα και το επίπεδο, και ο Δημήτρης δίνει προσωπική προσφορά όταν επικοινωνήσετε μαζί του (σελίδα /contact).',
    ],
    booking: [
      'Στη σελίδα Ημερολόγιο (/calendar) φαίνονται οι ώρες που είναι ήδη κλεισμένες. Μια κενή ώρα μπορεί να ζητηθεί με το κουμπί Νέα κράτηση και ο Δημήτρης επιβεβαιώνει το αίτημα.',
      'Η Ψηφιακή Γραμματεία δεν βλέπει το ημερολόγιο και δεν κλείνει μαθήματα. Για διαθεσιμότητα, το ημερολόγιο (/calendar) ή η επικοινωνία με τον Δημήτρη είναι ο σωστός δρόμος.',
      'Μαθητές που έχουν συμφωνήσει με τον Δημήτρη μπορούν να συνδεθούν στο site και να κλείνουν απευθείας μαθήματα.',
      'Με σύνδεση μέσω Google (κουμπί Σύνδεση πάνω δεξιά, χωρίς νέο κωδικό) ο μαθητής έχει τη σελίδα Τα μαθήματά μου (/my-lessons): βλέπει τα επόμενα μαθήματά του, ζητά αλλαγή ώρας διαλέγοντας νέα ελεύθερη ώρα και ακυρώνει όταν απομένουν τουλάχιστον 48 ώρες.',
      'Αλλαγή ώρας μαθήματος: ο συνδεδεμένος μαθητής βλέπει τα δικά του μαθήματα με μωβ στο ημερολόγιο (/calendar), τα σέρνει σε νέα ελεύθερη ώρα ή τα πατά και διαλέγει Αλλαγή ώρας, και στέλνεται αίτημα στον Δημήτρη. Όποιος μόλις έκλεισε μετακινεί ή ακυρώνει την κράτησή του μέσα σε 15 λεπτά, και χωρίς λογαριασμό.',
      'Αν μια ώρα είναι κλεισμένη, πατώντας πάνω της στο ημερολόγιο (/calendar) αφήνει κανείς το email του και ειδοποιείται μία φορά αν ελευθερωθεί. Δεν χρειάζεται λογαριασμός.',
      'Από τη σελίδα Τα μαθήματά μου ο μαθητής μπορεί να προσθέσει τα μαθήματά του στο Google, Apple ή Outlook Calendar με προσωπικό σύνδεσμο. Ενημερώνονται μόνα τους όταν κλείνει, αλλάζει ή ακυρώνει μάθημα (στο Google με καθυστέρηση λίγων ωρών).',
      'Συνδεδεμένοι μαθητές μπορούν να κλείσουν μάθημα που επαναλαμβάνεται κάθε εβδομάδα, την ίδια μέρα και ώρα, για 1 έως 6 μήνες, από το πεδίο Επανάληψη στη φόρμα κράτησης.',
      'Μετά από κάθε κράτηση, έγκριση, αλλαγή ή ακύρωση ο μαθητής λαμβάνει email.',
    ],
    pages: [
      'Σελίδες του site: Αρχική (/), Υπηρεσίες (/services), Μαθήματα (/services/subjects), Σχολές (/services/schools), Συμβουλευτική (/services/consulting), Επισκευές (/services/repairs), Σχετικά με εμένα (/about), Επικοινωνία (/contact), Ημερολόγιο (/calendar), Έργα (/work), Game Dev για παιδιά (/services/game-dev), Ασκήσεις (/exercises), Παιχνίδια (/play), Τα μαθήματά μου (/my-lessons), Σύνδεση (/login).',
    ],
    assistant: [
      'Η Ψηφιακή Γραμματεία είναι βοηθός με τεχνητή νοημοσύνη. Απαντά μόνο με βάση τις πληροφορίες του site και μπορεί να κάνει λάθη, οπότε για κάτι σημαντικό είναι καλό να επιβεβαιώνεται με τον Δημήτρη.',
    ],
  },
  en: {
    who: [
      'Dimitris Meimaridis is a private tutor in Computer Science, Mathematics and Physics in Thessaloniki, Greece. He also teaches Game Development.',
      `He has ${STATS.YEARS} years of experience, ${STATS.STUDENTS} students and ${STATS.SUBJECTS} subject areas.`,
      'Lessons take place in person in Thessaloniki or online by video call, for students from all over Greece and abroad.',
    ],
    contact: [
      `Contact Dimitris: email ${CONTACT_INFO.EMAIL}, phone, WhatsApp and Viber ${CONTACT_INFO.PHONE}, or the form on the Contact page (/contact). For a quick answer, WhatsApp or Viber is recommended.`,
      'Contact hours: Monday to Sunday, 9:00 to 21:00 (Greece time). A reply usually comes within 2 to 4 hours.',
    ],
    gamedev: [
      'Dimitris teaches Game Development and AI for kids and teens (page /services/game-dev): Roblox Studio with Luau, Unity with C#, Godot with GDScript, 3D design with Blender, and using AI tools properly for code, images and 3D models.',
      'Ages for game development: usually from 8 with Roblox Studio, from 10-11 with Godot and from 12 with Unity. No previous experience is needed. The child works on their own game and publishes it at the end.',
      'Game development lessons are online for children in Greece and abroad (UK, Europe and beyond), in English or Greek, and in person in Thessaloniki. Parents can sit in. A Windows or Mac computer is needed (Roblox Studio does not run on tablets or Chromebooks) and all tools are free.',
      'Dimitris runs a robotics lab with the Loona robot. On the Loona Lab page (/services/game-dev/loona) kids build a block program for Loona, test it on screen and save it with their first name, no account needed, so Dimitris can run it on the robot in class. The simulation is 3D (a room, Mars, a neon city), has 8 missions with stars, and in "Teach the AI" kids teach the computer their own hand signs in front of the camera and drive the robot with them. There are also two games for English and AI: in "Loona Says" kids listen to English commands and do them in the air in front of the camera, alone or in two teams, and in "Mind Reader" Loona guesses an animal with English questions and then they swap roles. The camera picture stays on the device.',
      'Dimitris makes his own games in Unity and Roblox. Game development and AI "vibe coding" lessons are also available for adults.',
    ],
    pricing: [
      'Prices are not published on the site. They depend on the subject and level, and Dimitris gives a personal quote when you contact him (page /contact).',
    ],
    booking: [
      'The Calendar page (/calendar) shows the times that are already taken. An empty slot can be requested with the New booking button, and Dimitris confirms the request.',
      'The Digital Assistant cannot see the calendar and does not book lessons. For availability, the calendar (/calendar) or contacting Dimitris is the right way.',
      'Students who have agreed with Dimitris can sign in to the site and book lessons directly.',
      'With Google sign-in (Sign in button at the top right, no new password) a student gets the My lessons page (/my-lessons): upcoming lessons, time-change requests by picking a new free slot, and cancellation when at least 48 hours remain.',
      'Changing a lesson time: signed-in students see their own lessons in purple on the calendar (/calendar), drag them to a new free time or click them and choose Change time, and a request goes to Dimitris. Anyone who has just booked can move or cancel that booking within 15 minutes, even without an account.',
      'If a time is booked, clicking it on the calendar (/calendar) lets anyone leave an email and get one alert if it becomes free. No account needed.',
      'From My lessons a student can add their lessons to Google, Apple or Outlook Calendar with a personal link. They update on their own when lessons are booked, moved or cancelled (Google may take a few hours).',
      'Signed-in students can book a lesson that repeats every week, same day and time, for 1 to 6 months, from the Repeat field in the booking form.',
      'After every booking, approval, change or cancellation the student receives an email.',
    ],
    pages: [
      'Site pages: Home (/), Services (/services), Lessons (/services/subjects), Schools (/services/schools), Consulting (/services/consulting), Repairs (/services/repairs), About (/about), Contact (/contact), Calendar (/calendar), Work (/work), Game Dev for kids (/services/game-dev), Exercises (/exercises), Play (/play), My lessons (/my-lessons), Sign in (/login).',
    ],
    assistant: [
      'The Digital Assistant is an AI helper. It answers only from the information on this site and can make mistakes, so anything important is worth confirming with Dimitris.',
    ],
  },
};
