// 게임 데이터: 약품과 수치 정의. 약품은 모두 가상이며, 여기에 항목을 추가하면 화면에 자동으로 나타난다.
var GameData = {
  // 실험체 수치 (0~100)
  stats: [
    { id: 'hp', name: '체력', start: 100 },
    { id: 'mood', name: '기분', start: 50 },
    { id: 'mutation', name: '변이', start: 0 },
  ],
  // effects: 1칸당 수치 변화 / look: 1칸당 겉모습 변화 (size 는 배율에 더해지는 값)
  drugs: [
    { id: 'giggle', name: '깔깔 시럽', color: '#ff5d8f', hint: '기분이 좋아진다', effects: { mood: 15, hp: -5 }, look: {}, reaction: '말랑이가 킥킥 웃는다!' },
    { id: 'grow', name: '쑥쑥 용액', color: '#3a86ff', hint: '몸이 커진다', effects: { hp: -8, mutation: 8 }, look: { size: 0.08 }, reaction: '말랑이가 부풀어 오른다!' },
    { id: 'shrink', name: '쪼꼬미 용액', color: '#8f4ad9', hint: '몸이 작아진다', effects: { hp: -8, mutation: 8 }, look: { size: -0.08 }, reaction: '말랑이가 쪼그라든다!' },
    { id: 'glitch', name: '수상한 원액', color: '#f0561d', hint: '변이가 크게 오른다', effects: { hp: -12, mood: -10, mutation: 20 }, look: {}, reaction: '말랑이 몸에 무늬가 돋는다…' },
    { id: 'rest', name: '포근 회복제', color: '#12a594', hint: '체력을 되찾는다', effects: { hp: 15, mutation: -5 }, look: {}, reaction: '말랑이가 편안해 보인다.' },
  ],
  doses: [1, 2, 3],
  sizeRange: [0.6, 1.2],
  baseColor: '#8fd3ff',
};
if (typeof module !== 'undefined') module.exports = GameData;
