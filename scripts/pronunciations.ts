// Bộ phiên âm của Kokoro đọc sai vài từ một mặt chữ hai cách đọc. Sửa đúng câu đó: [phiên âm sai, phiên âm đúng].
// Thêm hay đổi dòng nào thì chạy: npm run narration -- --fixed
type Fix = [wrong: string, right: string]

const USE: Fix = ['jˈuːs', 'jˈuːz'] // động từ, cả "uses"
const CLOSE: Fix = ['klˈoʊs', 'klˈoʊz'] // động từ
const LIVE: Fix = ['lˈaɪv', 'lˈɪv'] // động từ, cả "lives"
const READ: Fix = ['ɹˈiːd', 'ɹˈɛd'] // quá khứ
const TEAR: Fix = ['tˈɪɹ', 'tˈɛɹ'] // xé

export const FIXES: Record<string, Fix> = {
  'They plan to sell their old car and use the money for travel.': USE,
  'This dish uses pork, which comes from pigs.': USE,
  'Use a spoon to stir the sugar into your tea.': USE,
  'Use the broom to sweep the dust off the floor.': USE,
  'Use this spoon to eat your soup.': USE,
  'Write in pencil, or use your pencil, so that you can erase mistakes.': USE,
  'Use your ruler to draw a straight line ten centimetres long.': USE,
  'Use this formula to calculate the area of the circle.': USE,
  'The school uses an online system to record grades.': USE,
  'Use a yellow pen to highlight the important words.': USE,
  'The giraffe uses its long neck to eat leaves from tall trees.': USE,
  '"Use it in your own sentence.': USE,
  'My sister uses the broom to sweep the floor after dinner.': USE,
  'Please close the gate at the end of the path after you drive in.': CLOSE,
  'The programmers fixed the bug that made the app close.': CLOSE,
  'Close the textbook and try to explain the main idea from memory.': CLOSE,
  'The royal family lives in a magnificent palace.': LIVE,
  'Many animals live among the trees in the forest.': LIVE,
  'Italian cooks tear fresh basil leaves over tomatoes.': TEAR,
  'She read about its main product and prepared answers the night before.': READ,
  'At home, she read the label and found that it had to be cleaned by a professional, which would cost a lot each time.': READ,
  'I read an interesting article about space in the newspaper.': READ,
}
