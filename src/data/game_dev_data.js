// Σελίδα Game Dev & AI για παιδιά και εφήβους (/services/game-dev), ανά γλώσσα.
// Οι ερωτήσεις (faq) διαβάζονται και από την Ψηφιακή Γραμματεία και μπαίνουν στις στατικές σελίδες για τα AI bots.
import { Blocks, Box, Feather, Shapes, Sparkles } from 'lucide-react';

export const gameDevData = {
  el: {
    hero: {
      eyebrow: 'Υπηρεσιες · Game Dev & AI',
      title: 'Game Development & AI για παιδιά και εφήβους',
      subtitle: 'Το παιδί φτιάχνει το δικό του παιχνίδι σε Roblox, Unity ή Godot, μαθαίνει προγραμματισμό, 3D σχεδιασμό και πώς να δουλεύει σωστά με την τεχνητή νοημοσύνη.',
    },
    intro: 'Τα παιδιά ήδη αγαπούν τα παιχνίδια. Στα μαθήματα περνάνε από τη θέση του παίκτη στη θέση του δημιουργού: σχεδιάζουν πίστες, γράφουν κώδικα, φτιάχνουν χαρακτήρες σε 3D και στο τέλος έχουν ένα παιχνίδι που παίζουν οι φίλοι τους. Μέσα από αυτό μαθαίνουν προγραμματισμό, λογική, μαθηματικά και φυσική, και πώς να χρησιμοποιούν εργαλεία AI με κρίση, όχι τυφλά. Φτιάχνω και τα δικά μου παιχνίδια σε Unity και Roblox, οπότε τα μαθήματα ακολουθούν τον τρόπο που δουλεύει ένα πραγματικό project.',
    sections: [
      {
        key: 'roblox',
        icon: Blocks,
        title: 'Roblox Studio (Luau)',
        body: 'Το πιο γρήγορο ξεκίνημα για μικρότερες ηλικίες. Φτιάχνουμε obby, tycoon και simulator παιχνίδια: σενάρια σε Luau, καταστήματα και νομίσματα, leaderboards, αποθήκευση προόδου των παικτών και δημοσίευση του παιχνιδιού για να το παίξουν φίλοι και οικογένεια.',
        tags: ['Luau', 'Obby & Tycoon', 'Shops & Leaderboards', 'DataStores', 'Δημοσίευση στο Roblox'],
      },
      {
        key: 'unity',
        icon: Box,
        title: 'Unity (C#)',
        body: 'Η μηχανή που χρησιμοποιούν πραγματικά studios. Παιχνίδια 2D και 3D με C#: κίνηση χαρακτήρα, φυσική, εχθροί, UI, ήχος και export σε υπολογιστή ή web. Ιδανικό για εφήβους που θέλουν να το πάρουν στα σοβαρά, και για GCSE / A-Level Computing.',
        tags: ['C#', '2D & 3D', 'Physics', 'UI', 'Export για PC & Web'],
      },
      {
        key: 'godot',
        icon: Feather,
        title: 'Godot (GDScript)',
        body: 'Δωρεάν, ελαφριά μηχανή ανοιχτού κώδικα που τρέχει σχεδόν σε κάθε υπολογιστή. Το GDScript μοιάζει με Python, οπότε είναι εξαιρετική πρώτη «κανονική» μηχανή παιχνιδιών, και ταυτόχρονα μαθαίνει το παιδί και Python λογική.',
        tags: ['GDScript', 'Python λογική', '2D παιχνίδια', 'Δωρεάν & open source'],
      },
      {
        key: 'blender',
        icon: Shapes,
        title: '3D σχεδιασμός (Blender)',
        body: 'Το παιδί φτιάχνει τους δικούς του χαρακτήρες, αντικείμενα και κόσμους σε 3D και τα βάζει στο παιχνίδι του. Μαθαίνει μοντελοποίηση, υφές και βασικό animation, δεξιότητες που χρησιμεύουν και πέρα από τα παιχνίδια.',
        tags: ['Blender', 'Μοντελοποίηση', 'Υφές', 'Animation', 'Από το Blender στο παιχνίδι'],
      },
      {
        key: 'ai',
        icon: Sparkles,
        title: 'AI ως εργαλείο δημιουργού',
        body: 'Το AI αλλάζει τον τρόπο που φτιάχνονται τα παιχνίδια. Μαθαίνουμε να το χρησιμοποιούμε σωστά: να ζητάμε βοήθεια για κώδικα και να καταλαβαίνουμε τι μας δίνει, να φτιάχνουμε ιδέες, εικόνες και 3D μοντέλα, και να ελέγχουμε τα λάθη του. Ο στόχος είναι το παιδί να καταλαβαίνει τον κώδικα, όχι απλά να τον αντιγράφει.',
        tags: ['AI για κώδικα', 'Prompting', 'AI για 3D & εικόνες', 'Κριτική σκέψη', 'Ασφαλής χρήση'],
      },
    ],
    process: {
      title: 'Πώς δουλεύουμε',
      steps: [
        { title: 'Γνωριμία', body: 'Μιλάμε με το παιδί για τα παιχνίδια που αγαπά και διαλέγουμε μηχανή ανάλογα με την ηλικία και τον υπολογιστή του.' },
        { title: 'Το δικό του παιχνίδι', body: 'Από το πρώτο μάθημα δουλεύουμε πάνω σε μια ιδέα του παιδιού, όχι σε ξερές ασκήσεις.' },
        { title: 'Παίζει κάθε λίγα μαθήματα', body: 'Κάθε λίγα μαθήματα υπάρχει μια νέα έκδοση που μπορεί να δοκιμάσει και να δείξει.' },
        { title: 'Δημοσίευση', body: 'Στο τέλος το παιχνίδι δημοσιεύεται ή γίνεται export, και τα αρχεία μένουν στο παιδί.' },
      ],
    },
    faqTitle: 'Συχνές ερωτήσεις γονέων',
    faq: [
      { question: 'Από ποια ηλικία;', answer: 'Συνήθως από 8 ετών με Roblox Studio, από 10-11 με Godot και από 12 με Unity. Κάθε παιδί είναι διαφορετικό, οπότε το αποφασίζουμε στην πρώτη γνωριμία.' },
      { question: 'Χρειάζεται προηγούμενη εμπειρία;', answer: 'Όχι. Ξεκινάμε από το μηδέν, και τα παιδιά που έχουν ήδη ξεκινήσει μόνα τους συνεχίζουν από εκεί που βρίσκονται.' },
      { question: 'Τι υπολογιστή χρειάζεται;', answer: 'Υπολογιστή Windows ή Mac. Το Roblox Studio δεν τρέχει σε tablet ή Chromebook. Το Godot τρέχει και σε πιο παλιούς υπολογιστές, ενώ το Unity θέλει λίγο πιο δυνατό μηχάνημα. Όλα τα εργαλεία είναι δωρεάν.' },
      { question: 'Γίνονται online;', answer: 'Ναι, online με κοινή χρήση οθόνης, για παιδιά από την Ελλάδα και το εξωτερικό, στα ελληνικά ή στα αγγλικά. Στη Θεσσαλονίκη γίνονται και δια ζώσης.' },
      { question: 'Μπορώ να παρακολουθώ ως γονέας;', answer: 'Βεβαίως. Μπορείτε να κάθεστε στο μάθημα, και σας λέω τι κάναμε και πώς προχωρά το παιδί.' },
      { question: 'Είναι ασφαλές για παιδιά;', answer: 'Δουλεύουμε στα εργαλεία δημιουργίας, όχι στο online παιχνίδι με αγνώστους. Οι λογαριασμοί (π.χ. Roblox) ανήκουν στον γονέα, και δεν μοιραζόμαστε προσωπικά στοιχεία μέσα στα παιχνίδια.' },
    ],
    lab: {
      title: 'Robotics lab: Loona Lab',
      body: 'Στο robotics lab τα παιδιά προγραμματίζουν τη Loona, ένα ρομπότ-κουτάβι. Φτιάχνουν το πρόγραμμα με blocks εδώ στο site, το δοκιμάζουν σε 3D προσομοίωση και το τρέχουμε στο ρομπότ στο μάθημα. Διδάσκουν και ένα AI να καταλαβαίνει τα σήματα του χεριού τους.',
      button: 'Άνοιξε το Loona Lab',
    },
    openNote: {
      title: 'Και για ενήλικες',
      body: 'Αν είστε ενήλικας και θέλετε να φτιάξετε το πρώτο σας παιχνίδι ή να μάθετε να «vibe-code-άρετε» σωστά με AI, τα ίδια μαθήματα γίνονται και για εσάς.',
    },
    cta: { title: 'Ας φτιάξουμε το πρώτο παιχνίδι', button: 'Κλεισε μαθημα' },
  },

  en: {
    hero: {
      eyebrow: 'Services · Game Dev & AI',
      title: 'Game Development & AI for Kids and Teens',
      subtitle: 'Your child builds their own game in Roblox, Unity or Godot, and learns coding, 3D design and how to work with AI the right way.',
    },
    intro: 'Kids already love games. In these lessons they move from player to creator: they design levels, write code, build characters in 3D and end up with a game their friends can play. Along the way they learn programming, logic, maths and physics, and how to use AI tools with judgement instead of blindly. I make my own games in Unity and Roblox, so lessons follow the way a real project works.',
    sections: [
      {
        key: 'roblox',
        icon: Blocks,
        title: 'Roblox Studio (Luau)',
        body: 'The quickest start for younger children. We build obby, tycoon and simulator games: Luau scripting, shops and currency, leaderboards, saving player progress, and publishing the game so friends and family can play it.',
        tags: ['Luau', 'Obby & Tycoon', 'Shops & Leaderboards', 'DataStores', 'Publishing on Roblox'],
      },
      {
        key: 'unity',
        icon: Box,
        title: 'Unity (C#)',
        body: 'The engine real studios use. 2D and 3D games in C#: character movement, physics, enemies, UI, sound, and exporting to PC or the web. Ideal for teens who want to take it seriously, and for GCSE / A-Level Computing.',
        tags: ['C#', '2D & 3D', 'Physics', 'UI', 'Export to PC & Web'],
      },
      {
        key: 'godot',
        icon: Feather,
        title: 'Godot (GDScript)',
        body: 'A free, lightweight, open-source engine that runs on almost any computer. GDScript looks like Python, so it is a great first "real" game engine and teaches Python-style thinking at the same time.',
        tags: ['GDScript', 'Python-style coding', '2D games', 'Free & open source'],
      },
      {
        key: 'blender',
        icon: Shapes,
        title: '3D design (Blender)',
        body: 'Your child creates their own characters, props and worlds in 3D and brings them into their game. They learn modelling, textures and basic animation, skills that are useful well beyond games.',
        tags: ['Blender', 'Modelling', 'Textures', 'Animation', 'From Blender to the game'],
      },
      {
        key: 'ai',
        icon: Sparkles,
        title: 'AI as a creator\'s tool',
        body: 'AI is changing how games are made. We learn to use it properly: asking for help with code and understanding what it returns, generating ideas, images and 3D models, and spotting its mistakes. The goal is for your child to understand the code, not just copy it.',
        tags: ['AI for coding', 'Prompting', 'AI for 3D & images', 'Critical thinking', 'Safe use'],
      },
    ],
    process: {
      title: 'How we work',
      steps: [
        { title: 'Getting to know each other', body: 'We talk about the games your child loves and choose an engine that suits their age and computer.' },
        { title: 'Their own game', body: 'From the first lesson we work on your child\'s own idea, not on dry exercises.' },
        { title: 'Something playable often', body: 'Every few lessons there is a new version they can play and show off.' },
        { title: 'Publishing', body: 'At the end the game is published or exported, and the project files stay with your child.' },
      ],
    },
    faqTitle: 'Questions parents ask',
    faq: [
      { question: 'What age is it for?', answer: 'Usually from 8 with Roblox Studio, from 10-11 with Godot and from 12 with Unity. Every child is different, so we decide in the first meeting.' },
      { question: 'Does my child need experience?', answer: 'No. We start from zero, and children who have already started on their own continue from where they are.' },
      { question: 'What computer is needed?', answer: 'A Windows or Mac computer. Roblox Studio does not run on tablets or Chromebooks. Godot runs on older computers too, while Unity needs a slightly more powerful machine. All the tools are free.' },
      { question: 'Are lessons online?', answer: 'Yes, online with screen sharing, for children in Greece and abroad (UK, Europe and beyond), in English or Greek. In-person lessons are also available in Thessaloniki.' },
      { question: 'Can I sit in as a parent?', answer: 'Of course. You are welcome to join the lesson, and I keep you updated on what we did and how your child is progressing.' },
      { question: 'Is it safe for children?', answer: 'We work inside the creation tools, not in online play with strangers. Accounts (for example Roblox) belong to the parent, and we never share personal details inside games.' },
    ],
    lab: {
      title: 'Robotics lab: Loona Lab',
      body: 'In the robotics lab kids program Loona, a robot puppy. They build the program with blocks right here on the site, test it in a 3D simulation, and we run it on the robot in class. They also teach an AI to read their hand signs.',
      button: 'Open Loona Lab',
    },
    openNote: {
      title: 'For adults too',
      body: 'If you are an adult who wants to build a first game, or learn to "vibe code" properly with AI, the same lessons are available for you.',
    },
    cta: { title: 'Let\'s build the first game', button: 'Book a lesson' },
  },
};
