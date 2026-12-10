// The app signs the same words under the same version (be-strong-again Core/Intake.swift: Waiver).
// Change a word here and the version must change there too; scripts/test-waiver-matches-app.mjs checks.
export const WAIVER_VERSION = '2026-12-05';
export const legalSections = [
  {
    num: '1\uFE0F\u20E3',
    title: 'Assumption of Risk',
    text: 'You acknowledge that physical exercise involves inherent risks of injury. You voluntarily assume all risks associated with participating in any workout program, exercise routine, or physical activity recommended or provided through this platform.',
  },
  {
    num: '2\uFE0F\u20E3',
    title: 'No Medical Advice',
    text: 'The content provided through this platform is for informational and educational purposes only. It is not intended to be a substitute for professional medical advice, diagnosis, or treatment. Always seek the advice of your physician or qualified health provider before beginning any exercise program.',
  },
  {
    num: '3\uFE0F\u20E3',
    title: 'Personal Responsibility',
    text: 'You are solely responsible for your own health and safety during any workout. You agree to listen to your body, use proper form, and stop exercising immediately if you feel pain, dizziness, or discomfort beyond normal exertion.',
  },
  {
    num: '4\uFE0F\u20E3',
    title: 'Release of Liability',
    text: 'You hereby release, waive, and discharge the platform, its trainers, coaches, and affiliates from any and all liability, claims, demands, or causes of action arising out of or related to any loss, damage, or injury that may be sustained while using this platform or participating in any exercise program.',
  },
  {
    num: '5\uFE0F\u20E3',
    title: 'No Guarantee of Results',
    text: 'Results from any exercise program vary from individual to individual. No specific results are guaranteed. Your success depends on many factors including but not limited to your consistency, effort, diet, and genetics.',
  },
  {
    num: '6\uFE0F\u20E3',
    title: 'Digital Conduct',
    text: 'You agree to use this platform responsibly and not to share your access credentials with others. You agree not to reverse engineer, copy, or redistribute any content or programming provided through this platform.',
  },
  {
    num: '7\uFE0F\u20E3',
    title: 'Intellectual Property',
    text: 'All workout programs, content, designs, and materials on this platform are the intellectual property of the platform and its creators. Unauthorized reproduction or distribution is strictly prohibited.',
  },
  {
    num: '8\uFE0F\u20E3',
    title: 'Agreement',
    text: 'By clicking "Accept" below, you confirm that you have read, understood, and agree to all terms stated above. You confirm that you are at least 18 years of age or have parental/guardian consent to use this platform.',
  },
];
