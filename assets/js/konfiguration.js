/* Einstellungen der Website.
 *
 * formularEndpunkt: Adresse der Google-Apps-Script-Webanwendung, die die
 * Nachrichten des Kontaktformulars entgegennimmt und nach Supabase schreibt.
 * Einrichtung: siehe backend/README.md.
 *
 * Solange der Eintrag leer ist, bietet das Formular den Versand über das
 * E-Mail-Programm an. Die Seite funktioniert also auch ohne Backend.
 */
window.ALKAWAKIBI_KONFIGURATION = {
  formularEndpunkt: 'https://script.google.com/macros/s/AKfycbwyzYtRQd3bXgLtsO8fftmCg24tZOpO-kdrmA7RoGOVB7XIie-onvILvwpETrcMXtCXkA/exec',
  ersatzEmail: 'info@alkawakibi.org'
};
