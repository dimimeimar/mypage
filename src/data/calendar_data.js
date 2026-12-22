// Κείμενο της σελίδας Calendar, οργανωμένο ανά γλώσσα.
// Χρήση: const t = calendarData[language] || calendarData.el;

export const calendarData = {
  el: {
    loading: 'Φόρτωση ημερολογίου...',
    hero: {
      title: 'Πρόγραμμα & Κράτηση',
      subtitle: 'Επιλέξτε μια κενή ώρα στο ημερολόγιο για να κλείσετε μάθημα'
    },
    cardHeader: {
      title: 'Επιλέξτε Ημερομηνία & Ώρα',
      timezone: 'Ώρα Ελλάδας (EET)'
    },
    calendarMessages: {
      next: 'Επόμενο',
      previous: 'Προηγούμενο',
      today: 'Σήμερα',
      month: 'Μήνας',
      week: 'Εβδομάδα',
      day: 'Ημέρα',
      agenda: 'Ατζέντα',
      date: 'Ημερομηνία',
      time: 'Ώρα',
      event: 'Μάθημα',
      noEventsInRange: 'Δεν υπάρχουν μαθήματα σε αυτό το διάστημα',
      showMore: (total) => `+${total} ακόμα`
    },
    legend: [
      { key: 'admin', label: 'Κλεισμένο' },
      { key: 'mine', label: 'Δικό σας μάθημα' },
      { key: 'pending_request', label: 'Σε Αναμονή' },
      { key: 'available', label: 'Διαθέσιμο' }
    ],
    infoBox: {
      title: 'Πώς λειτουργεί;',
      items: [
        'Κάντε κλικ σε μια κενή θέση για κράτηση, ή σε μια κλεισμένη για να ειδοποιηθείτε αν ελευθερωθεί',
        'Κάνατε λάθος; Για 15 λεπτά μετακινείτε ή ακυρώνετε την κράτηση που μόλις κάνατε, και χωρίς λογαριασμό',
        'Συνδεδεμένοι: τα δικά σας μαθήματα έχουν άλλο χρώμα. Σύρετέ τα σε νέα ώρα ή πατήστε τα για αλλαγή ή ακύρωση'
      ]
    },
    undo: {
      booked: 'Η κράτησή σας επιβεβαιώθηκε',
      requested: 'Το αίτημά σας στάλθηκε',
      window: 'Μπορείτε να αλλάξετε την ώρα ή να ακυρώσετε για ακόμα',
      move: 'Αλλαγή ώρας',
      moved: 'Η ώρα άλλαξε.',
      button: 'Ακύρωση κράτησης',
      working: 'Ακύρωση...',
      done: 'Η κράτηση ακυρώθηκε.',
      closed: 'Το χρονικό όριο ακύρωσης έληξε. Επικοινωνήστε μαζί μου για αλλαγές.',
      failed: 'Η ακύρωση δεν ολοκληρώθηκε. Δοκιμάστε ξανά.',
      dismiss: 'Κλείσιμο'
    },
    signInHint: { text: 'Έχετε ήδη μάθημα; Για να το δείτε και να αλλάξετε ώρα:', link: 'Σύνδεση' },
    wait: {
      title: 'Αυτή η ώρα είναι κλεισμένη', body: 'Θέλετε email αν ελευθερωθεί;', email: 'Email', send: 'Ειδοποιήστε με', close: 'Κλείσιμο',
      done: 'Έγινε. Θα λάβετε ένα email αν ελευθερωθεί αυτή η ώρα.',
      errors: { bad_email: 'Ελέγξτε το email.', too_soon: 'Η ώρα είναι πολύ κοντά για ειδοποίηση.', slot_free: 'Η ώρα είναι ήδη ελεύθερη. Ανανεώστε τη σελίδα και κλείστε την.', rate_limit: 'Έχετε ήδη ζητήσει πολλές ειδοποιήσεις.', generic: 'Κάτι πήγε στραβά. Δοκιμάστε ξανά.' },
    },
    mine: {
      label: 'Το μάθημά σας', asked: 'Ζητήσατε αυτή την ώρα', hint: 'Τα δικά σας μαθήματα είναι με μωβ. Σύρετέ τα σε νέα ώρα ή πατήστε τα.',
      hintMobile: 'Τα δικά σας μαθήματα είναι με μωβ. Πατήστε τα για αλλαγή ώρας ή ακύρωση.', alreadyAsked: 'Υπάρχει ήδη αίτημα αλλαγής για αυτό το μάθημα. Με νέο αίτημα αντικαθίσταται το παλιό.',
    },
    alerts: {
      overlapSelect: 'Αυτή η ώρα είναι ήδη κλεισμένη. Παρακαλώ επιλέξτε άλλη.',
      overlapSubmit: 'Αυτή η ώρα έχει ήδη κλειστεί. Παρακαλώ επιλέξτε άλλη.',
      tooMany: 'Έγιναν πολλές κρατήσεις σε μικρό διάστημα. Δοκιμάστε αργότερα ή στείλτε μου μήνυμα.',
      pastTime: 'Αυτή η ώρα έχει ήδη περάσει. Παρακαλώ επιλέξτε μελλοντική ώρα.',
      genericError: 'Κάτι πήγε στραβά. Παρακαλώ δοκιμάστε ξανά.'
    },
    sync: {
      loading: 'Φόρτωση προγράμματος...',
      retrying: 'Το πρόγραμμα δεν φόρτωσε πλήρως. Γίνεται νέα προσπάθεια...',
      retryButton: 'Δοκιμή τώρα',
      blocked: 'Το πρόγραμμα φορτώνει ακόμα. Δοκιμάστε ξανά σε λίγα δευτερόλεπτα.'
    },
    bookButton: 'Νέα κράτηση',
    eventLabels: { busy: 'Κλεισμένο', pending: 'Σε αναμονή' },
    directBanner: 'Έχετε δικαίωμα άμεσης κράτησης: οι ώρες που κλείνετε (τουλάχιστον 48 ώρες νωρίτερα) επιβεβαιώνονται αυτόματα. Αν το email σας είναι Gmail, θα λάβετε πρόσκληση στο Google Calendar.',
    emailNotesFallback: 'Καμία',
    booking: {
      dateLocale: 'el-GR',
      title: 'Κλείσιμο Μαθήματος',
      verifiedBadge: 'Επιβεβαιωμένος Μαθητής - Άμεση Κράτηση',
      titleLabel: 'Τίτλος Κράτησης *',
      titlePlaceholder: "π.χ. Γιώργης - Φυσική Β' Λυκείου",
      emailLabel: 'Email *',
      emailHint: 'Το email χρησιμοποιείται για την επιβεβαίωση της κράτησης',
      timeSectionTitle: 'Ώρες Μαθήματος',
      dateLabel: 'Ημερομηνία',
      startLabel: 'Έναρξη',
      endLabel: 'Λήξη',
      durationLabel: 'Διάρκεια:',
      hourUnit: 'ώρα',
      hoursUnit: 'ώρες',
      minutesUnit: 'λεπτά',
      repeatLabel: 'Επανάληψη',
      repeatOnce: 'Μία φορά',
      repeatWeekly: (weeks, label) => `Κάθε εβδομάδα, ${label} (${weeks} μαθήματα)`,
      repeatPeriods: [[4, '1 μήνα'], [8, '2 μήνες'], [13, '3 μήνες'], [17, '4 μήνες'], [26, '6 μήνες']],
      repeatUntil: (day, last) => `Κάθε ${day} ίδια ώρα, μέχρι ${last}. Όσες εβδομάδες είναι ήδη πιασμένες παραλείπονται.`,
      repeatLogin: 'Για εβδομαδιαία επανάληψη συνδεθείτε με Google.',
      seriesResult: (ok, total, skipped) => `Κλείστηκαν ${ok} από ${total} μαθήματα.${skipped ? `\nΠιασμένες ώρες που παραλείφθηκαν: ${skipped}` : ''}\nΘα λάβετε email επιβεβαίωσης.`,
      seriesNone: 'Καμία από τις εβδομάδες δεν ήταν ελεύθερη. Διαλέξτε άλλη ώρα.',
      seriesTooMany: 'Έχετε ήδη πολλά αιτήματα σε αναμονή. Περιμένετε να εγκριθούν και δοκιμάστε ξανά.',
      notesLabel: 'Σημειώσεις (προαιρετικό)',
      notesPlaceholder: 'Επιπλέον πληροφορίες...',
      cancelButton: 'Ακύρωση',
      submitButton: 'Κλείσιμο Μαθήματος',
      submitPendingButton: 'Αποστολή Αίτησης',
      submittingButton: 'Υποβολή...',
      directTooSoon: 'Άμεση κράτηση γίνεται όταν η ώρα απέχει τουλάχιστον 48 ώρες. Για πιο κοντινή ώρα θα σταλεί αίτημα και θα το εγκρίνω εγώ.',
      infoNote: 'Η αίτησή σας θα εξεταστεί και θα λάβετε επιβεβαίωση σύντομα',
      validation: {
        emailRequired: 'Το email είναι υποχρεωτικό',
        emailInvalid: 'Μη έγκυρο email',
        titleRequired: 'Ο τίτλος είναι υποχρεωτικός',
        timeRequired: 'Επιλέξτε ώρες έναρξης και λήξης',
        timeOrder: 'Η ώρα λήξης πρέπει να είναι μετά την έναρξη',
        pastTime: 'Η ώρα έναρξης έχει ήδη περάσει. Διαλέξτε μελλοντική ημερομηνία ή ώρα',
        minDuration: 'Το μάθημα πρέπει να διαρκεί τουλάχιστον 30 λεπτά',
        maxDuration: 'Το μάθημα δεν μπορεί να διαρκεί περισσότερο από 4 ώρες',
        submitError: 'Κάτι πήγε στραβά. Παρακαλώ δοκιμάστε ξανά.'
      }
    }
  },

  en: {
    loading: 'Loading calendar...',
    hero: {
      title: 'Schedule & Booking',
      subtitle: 'Select an available time slot on the calendar to book a lesson'
    },
    cardHeader: {
      title: 'Select Date & Time',
      timezone: 'Greece Time (EET)'
    },
    calendarMessages: {
      next: 'Next',
      previous: 'Previous',
      today: 'Today',
      month: 'Month',
      week: 'Week',
      day: 'Day',
      agenda: 'Agenda',
      date: 'Date',
      time: 'Time',
      event: 'Lesson',
      noEventsInRange: 'There are no lessons in this range',
      showMore: (total) => `+${total} more`
    },
    legend: [
      { key: 'admin', label: 'Booked' },
      { key: 'mine', label: 'Your lesson' },
      { key: 'pending_request', label: 'Pending' },
      { key: 'available', label: 'Available' }
    ],
    infoBox: {
      title: 'How it works',
      items: [
        'Click an empty slot to book, or a booked one to be told if it becomes free',
        'Made a mistake? For 15 minutes you can move or cancel the booking you just made, even without an account',
        'Signed in: your own lessons have a different colour. Drag them to a new time, or click them to change or cancel'
      ]
    },
    undo: {
      booked: 'Your booking is confirmed',
      requested: 'Your request has been sent',
      window: 'You can change the time or cancel for another',
      move: 'Change time',
      moved: 'The time was changed.',
      button: 'Cancel booking',
      working: 'Cancelling...',
      done: 'The booking was cancelled.',
      closed: 'The cancellation window has closed. Please contact me for changes.',
      failed: 'The cancellation did not complete. Please try again.',
      dismiss: 'Close'
    },
    signInHint: { text: 'Already have a lesson? To see it and change its time:', link: 'Sign in' },
    wait: {
      title: 'This time is booked', body: 'Want an email if it becomes free?', email: 'Email', send: 'Notify me', close: 'Close',
      done: 'Done. You will get one email if this time becomes free.',
      errors: { bad_email: 'Check the email address.', too_soon: 'This time is too close for an alert.', slot_free: 'This time is already free. Refresh the page and book it.', rate_limit: 'You have already asked for many alerts.', generic: 'Something went wrong. Please try again.' },
    },
    mine: {
      label: 'Your lesson', asked: 'You asked for this time', hint: 'Your own lessons are purple. Drag them to a new time, or click them.',
      hintMobile: 'Your own lessons are purple. Tap them to change the time or cancel.', alreadyAsked: 'There is already a change request for this lesson. A new one replaces it.',
    },
    alerts: {
      overlapSelect: 'This time slot is already booked. Please choose another.',
      overlapSubmit: 'This time slot has already been booked. Please choose another.',
      tooMany: 'Too many bookings in a short time. Please try later or send me a message.',
      pastTime: 'That time has already passed. Please choose a future time.',
      genericError: 'Something went wrong. Please try again.'
    },
    sync: {
      loading: 'Loading schedule...',
      retrying: 'The schedule did not load fully. Trying again...',
      retryButton: 'Retry now',
      blocked: 'The schedule is still loading. Please try again in a few seconds.'
    },
    bookButton: 'New booking',
    eventLabels: { busy: 'Booked', pending: 'Pending' },
    directBanner: 'You have direct booking access: lessons you book (at least 48 hours ahead) are confirmed automatically. If your email is Gmail, you will receive a Google Calendar invitation.',
    emailNotesFallback: 'None',
    booking: {
      dateLocale: 'en-US',
      title: 'Book a Lesson',
      verifiedBadge: 'Verified Student - Instant Booking',
      titleLabel: 'Booking Title *',
      titlePlaceholder: 'e.g. George - Physics Grade 11',
      emailLabel: 'Email *',
      emailHint: 'Your email is used to confirm the booking',
      timeSectionTitle: 'Lesson Time',
      dateLabel: 'Date',
      startLabel: 'Start',
      endLabel: 'End',
      durationLabel: 'Duration:',
      hourUnit: 'hour',
      hoursUnit: 'hours',
      minutesUnit: 'minutes',
      repeatLabel: 'Repeat',
      repeatOnce: 'Just once',
      repeatWeekly: (weeks, label) => `Every week, ${label} (${weeks} lessons)`,
      repeatPeriods: [[4, '1 month'], [8, '2 months'], [13, '3 months'], [17, '4 months'], [26, '6 months']],
      repeatUntil: (day, last) => `Every ${day} at the same time, until ${last}. Weeks that are already taken are skipped.`,
      repeatLogin: 'Sign in with Google to repeat weekly.',
      seriesResult: (ok, total, skipped) => `${ok} of ${total} lessons booked.${skipped ? `\nTaken times that were skipped: ${skipped}` : ''}\nYou will get a confirmation email.`,
      seriesNone: 'None of those weeks were free. Choose another time.',
      seriesTooMany: 'You already have many requests waiting. Wait for them to be approved and try again.',
      notesLabel: 'Notes (optional)',
      notesPlaceholder: 'Additional information...',
      cancelButton: 'Cancel',
      submitButton: 'Book Lesson',
      submitPendingButton: 'Send Request',
      submittingButton: 'Submitting...',
      directTooSoon: 'Instant booking works when the lesson is at least 48 hours away. For a closer time a request will be sent and I will approve it.',
      infoNote: "Your request will be reviewed and you'll receive a confirmation shortly",
      validation: {
        emailRequired: 'Email is required',
        emailInvalid: 'Invalid email',
        titleRequired: 'Title is required',
        timeRequired: 'Select start and end times',
        timeOrder: 'End time must be after start time',
        pastTime: 'The start time has already passed. Choose a future date or time',
        minDuration: 'The lesson must last at least 30 minutes',
        maxDuration: 'The lesson cannot last more than 4 hours',
        submitError: 'Something went wrong. Please try again.'
      }
    }
  }
};

// Χρώματα ανά status - ίδια keys με το legend, χρησιμοποιούνται και στο eventStyleGetter
export const STATUS_COLORS = {
  admin: '#1a1a1a',
  verified_user: '#2d7a7a',
  mine: '#6b4fb3',
  pending_request: '#d4a853',
  available: '#5a8a72'
};