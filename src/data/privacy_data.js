// Πολιτική απορρήτου, ανά γλώσσα. Κάθε ενότητα: { title, body: [παράγραφοι] ή items: [λίστα] }.
// Έλεγχος από τον ιδιοκτήτη πριν τη δημοσίευση: το κείμενο περιγράφει πώς λειτουργεί σήμερα το site.

export const privacyData = {
  el: {
    title: 'Πολιτική Απορρήτου',
    subtitle: 'Ποια στοιχεία συλλέγονται, γιατί και πώς μπορείτε να ζητήσετε διαγραφή τους.',
    updated: 'Τελευταία ενημέρωση: Δεκέμβριος 2026',
    sections: [
      {
        title: 'Ποιος είμαι',
        body: ['Υπεύθυνος για τα στοιχεία είναι ο Δημήτρης Μεϊμαρίδης, ιδιωτικός καθηγητής Πληροφορικής, Μαθηματικών και Φυσικής στη Θεσσαλονίκη (meimaridistutor.com).'],
      },
      {
        title: 'Ποια στοιχεία συλλέγονται',
        items: [
          'Φόρμα κράτησης: όνομα ή τίτλος κράτησης, email, σημειώσεις και η ώρα του μαθήματος που ζητάτε.',
          'Φόρμα επικοινωνίας: τα στοιχεία που συμπληρώνετε στο μήνυμά σας.',
          'Σύνδεση με Google (προαιρετική): το email και το όνομα του λογαριασμού σας Google, ώστε να βλέπετε τα μαθήματά σας, να ζητάτε αλλαγή ώρας και να κλείνετε εβδομαδιαία μαθήματα. Ο κωδικός σας δεν φτάνει ποτέ σε εμένα.',
          'Στατιστικά επισκεψιμότητας (Google Analytics μέσω Firebase): ανώνυμα στοιχεία χρήσης της σελίδας.',
        ],
      },
      {
        title: 'Γιατί τα χρησιμοποιώ',
        items: [
          'Για να οργανώσω και να επιβεβαιώσω τα μαθήματα, και να επικοινωνήσω μαζί σας γι' + "' " + 'αυτά.',
          'Για να τηρώ πρόγραμμα και απλά στατιστικά για τη δουλειά μου (π.χ. πόσες ώρες μαθημάτων ανά μήνα).',
          'Για να βελτιώνω το site με βάση τη συνολική επισκεψιμότητα.',
        ],
      },
      {
        title: 'Με ποιες υπηρεσίες επεξεργάζονται',
        items: [
          'Supabase: βάση δεδομένων και σύνδεση χρηστών, όπου αποθηκεύονται οι κρατήσεις, τα αρχεία που ανταλλάσσουμε (τα βλέπουν μόνο ο μαθητής και εγώ) και τα προγράμματα του Loona Lab (μόνο με μικρό όνομα, τα βλέπω μόνο εγώ). Αν ζητήσετε ειδοποίηση για μια κλεισμένη ώρα, το email σας σβήνεται μία μέρα μετά από αυτή.',
          'Google Calendar: τα εγκεκριμένα μαθήματα περνούν στο ημερολόγιό μου.',
          'Gmail (Google): τα email για τις κρατήσεις (επιβεβαιώσεις, αλλαγές, ακυρώσεις) και τα μηνύματα της φόρμας επικοινωνίας στέλνονται από τον λογαριασμό μου στο Gmail.',
          'Google Gemini API: η «Ψηφιακή Γραμματεία» στέλνει την ερώτησή σας (όχι άλλα στοιχεία) στο Gemini για να παραχθεί η απάντηση. Οι ερωτήσεις αποθηκεύονται στη βάση χωρίς όνομα ή IP, για βελτίωση του βοηθού. Μην γράφετε προσωπικά στοιχεία στη συνομιλία.',
          'Κάμερα στο Loona Lab («Δίδαξε το AI» και «Loona Says», προαιρετική): η εικόνα αναλύεται μέσα στη συσκευή σας, δεν αποθηκεύεται και δεν στέλνεται πουθενά. Το πρόγραμμα που αναγνωρίζει το χέρι (MediaPipe) κατεβαίνει από την υπηρεσία jsDelivr, που βλέπει τη διεύθυνση IP σας όπως κάθε ιστότοπος. Όταν η Loona «μιλάει», τη φωνή τη δίνει ο browser σας· με ορισμένες φωνές στέλνει το κείμενο στην εταιρεία του για να το διαβάσει.',
          'Google (Firebase Hosting και Analytics, Google Fonts) και YouTube (ενσωματωμένο βίντεο): φιλοξενία, στατιστικά και γραμματοσειρές.',
        ],
        note: 'Δεν πουλάω και δεν μοιράζομαι τα στοιχεία σας με τρίτους για διαφήμιση.',
      },
      {
        title: 'Πόσο καιρό τα κρατώ',
        body: ['Τα στοιχεία των μαθημάτων κρατούνται όσο χρειάζονται για την οργάνωση της συνεργασίας και τα στατιστικά μου. Μπορείτε να ζητήσετε διαγραφή ή διόρθωση οποιαδήποτε στιγμή.'],
      },
      {
        title: 'Τα δικαιώματά σας',
        body: ['Έχετε δικαίωμα πρόσβασης, διόρθωσης, διαγραφής και περιορισμού της επεξεργασίας των στοιχείων σας (GDPR). Για οποιοδήποτε αίτημα επικοινωνήστε μαζί μου στο email παρακάτω. Έχετε επίσης δικαίωμα καταγγελίας στην Αρχή Προστασίας Δεδομένων Προσωπικού Χαρακτήρα (dpa.gr).'],
      },
    ],
    contactTitle: 'Επικοινωνία',
    contactLead: 'Για ερωτήσεις ή αιτήματα σχετικά με τα στοιχεία σας:',
  },
  en: {
    title: 'Privacy Policy',
    subtitle: 'What data is collected, why, and how to ask for it to be deleted.',
    updated: 'Last updated: December 2026',
    sections: [
      {
        title: 'Who I am',
        body: ['The data controller is Dimitris Meimaridis, a private tutor in Computer Science, Mathematics and Physics in Thessaloniki, Greece (meimaridistutor.com).'],
      },
      {
        title: 'What data is collected',
        items: [
          'Booking form: your name or booking title, email, notes, and the lesson time you request.',
          'Contact form: whatever you write in your message.',
          'Sign in with Google (optional): the email and name of your Google account, so you can see your lessons, ask to change a time and book weekly lessons. I never receive your password.',
          'Visit statistics (Google Analytics through Firebase): anonymous usage data about the pages.',
        ],
      },
      {
        title: 'Why I use it',
        items: [
          'To organise and confirm lessons, and to contact you about them.',
          'To keep a schedule and simple statistics about my work (for example, lesson hours per month).',
          'To improve the site based on overall traffic.',
        ],
      },
      {
        title: 'Services that process it',
        items: [
          'Supabase: the database and user sign-in, where bookings, the files we exchange (visible only to the student and me) and Loona Lab programs (first name only, visible only to me) are stored. If you ask for an alert about a booked time, your email is deleted one day after it.',
          'Google Calendar: accepted lessons are added to my calendar.',
          'Gmail (Google): booking emails (confirmations, changes, cancellations) and contact form messages are sent from my Gmail account.',
          'Google Gemini API: the Digital Assistant sends your question (and nothing else about you) to Gemini to generate the answer. Questions are stored in the database without name or IP, to improve the assistant. Please do not enter personal data in the chat.',
          'Camera in Loona Lab ("Teach the AI" and "Loona Says", optional): the picture is analysed on your device, is not stored and is not sent anywhere. The hand recognition software (MediaPipe) is downloaded from jsDelivr, which sees your IP address like any website does. When Loona speaks, your browser provides the voice; with some voices it sends the text to its maker to be read aloud.',
          'Google (Firebase Hosting and Analytics, Google Fonts) and YouTube (embedded video): hosting, statistics and fonts.',
        ],
        note: 'I do not sell your data or share it with third parties for advertising.',
      },
      {
        title: 'How long I keep it',
        body: ['Lesson records are kept as long as needed to organise our work together and for my statistics. You can ask me to delete or correct them at any time.'],
      },
      {
        title: 'Your rights',
        body: ['You have the right to access, correct, delete and restrict the processing of your data (GDPR). To make a request, email me at the address below. You may also complain to the Hellenic Data Protection Authority (dpa.gr).'],
      },
    ],
    contactTitle: 'Contact',
    contactLead: 'For questions or requests about your data:',
  },
};
