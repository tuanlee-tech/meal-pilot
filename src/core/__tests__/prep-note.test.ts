import { describe, expect, it } from 'vitest';
import { parsePrepNote } from '../prep-note';

describe('parsePrepNote', () => {
  it('Viên Ức Gà Khoai Tây → 3 bước, chip thời gian, không có tips', () => {
    const note = 'Xay/băm ức gà trộn khoai tây luộc 5p nghiền, bột bắp, gia vị; vo viên nướng NCKD 10p/mặt. Ăn kèm dưa leo, tương ớt.';
    const { steps, tip } = parsePrepNote(note);

    expect(steps).toHaveLength(3);
    expect(tip).toBeNull();

    const segText = (s: number) => steps[s].segments.map((x) => x.text).join('');
    expect(segText(0)).toContain('Xay/băm ức gà trộn khoai tây luộc 5p nghiền, bột bắp, gia vị');
    expect(segText(1)).toContain('Vo viên nướng NCKD 10p/mặt');
    expect(segText(2)).toBe('Ăn kèm dưa leo, tương ớt');

    const t0 = steps[0].segments.find((x) => x.kind === 'time');
    expect(t0).not.toBeUndefined();
    expect(t0!.text).toBe('5p');

    const t1 = steps[1].segments.find((x) => x.kind === 'time');
    expect(t1).not.toBeUndefined();
    expect(t1!.text).toBe('10p/mặt');
  });

  it('Nấm Bò Nước Tương → 1 bước, hấp 15-20p, tách tip có tiền tố Lưu ý:', () => {
    const note = 'Ướp thịt bò cùng nước tương pha, xếp lên nấm đùi gà thái lát và hành lá, hấp 15-20p. (Lưu ý: Món gốc không kèm tinh bột, rất ít carb; có thể ăn kèm thêm 100g cơm hoặc 1 củ khoai nhỏ nếu cần thêm năng lượng buổi sáng).';
    const { steps, tip } = parsePrepNote(note);

    expect(steps).toHaveLength(1);
    expect(steps[0].segments.map((x) => x.text).join('')).toContain('hấp 15-20p');
    const temp = steps[0].segments.find((x) => x.kind === 'temp');
    expect(temp).toBeUndefined();
    const t = steps[0].segments.find((x) => x.kind === 'time');
    expect(t).not.toBeUndefined();
    expect(t!.text).toBe('15-20p');

    expect(tip).toBe('Món gốc không kèm tinh bột, rất ít carb; có thể ăn kèm thêm 100g cơm hoặc 1 củ khoai nhỏ nếu cần thêm năng lượng buổi sáng');
    expect(tip).not.toContain('Lưu ý:');
  });

  it('Ức Gà Đậu Hũ Sốt Cà → tip Gợi ý; TomYum → tip có thể', () => {
    const ugh = 'Phi thơm hành tỏi, xào cà chua nhuyễn thành sốt với chút mắm và đường, cho ức gà và đậu hũ non vào rim thấm. (Gợi ý ăn kèm 1 chén lưng cơm 130g nếu cần bổ sung tinh bột buổi tối).';
    const tom = 'Nấu tôm, cà chua, riềng, sả, mùi tàu, đậu hũ non, nấm rơm, ớt với cốt lẩu TomYum và 30ml nước cốt dừa. (Có thể ăn kèm 1 chén lưng cơm 130g nếu muốn đủ năng lượng).';

    expect(parsePrepNote(ugh).tip).toBe('Ăn kèm 1 chén lưng cơm 130g nếu cần bổ sung tinh bột buổi tối');
    expect(parsePrepNote(tom).tip).toBe('Ăn kèm 1 chén lưng cơm 130g nếu muốn đủ năng lượng');
  });

  it('Pepper Lunch → 1 bước, không tip, giữ toàn bộ parentheses sốt', () => {
    const note = 'Đảo nóng cơm trắng, thịt bò, bắp Mỹ, hành tây, ớt chuông, hành lá cùng sốt (2 mcf nước tương, 1 mcf dầu hào, 1 mcf tương ớt, 1/2 mcf mật ong, 1/2 mcf giấm, 1 mcf tỏi băm, nhiều tiêu đen).';
    const { steps, tip } = parsePrepNote(note);

    expect(steps).toHaveLength(1);
    expect(tip).toBeNull();
    const pepperText = steps[0].segments.map((x) => x.text).join('');
    expect(pepperText).toContain('(2 mcf nước tương, 1 mcf dầu hào');
    expect(pepperText).toContain('nhiều tiêu đen)');
    expect(pepperText).not.toMatch(/\.$/);
    expect(steps[0].segments.some((x) => x.kind === 'time' || x.kind === 'temp')).toBeFalsy();
  });

  it('Khoai Tây Chiên NCKD → 2 bước, bước 1 có nhiệt độ 160°C + thời gian 30p, bước 2 không có time/temp', () => {
    const note = 'Khoai tây cắt hạt lựu nướng NCKD 160°C 30p. Xào 100g tôm + 100g nấm rơm, nấu sốt từ sữa tươi, bột bắp và 1 lát phô mai.';
    const { steps } = parsePrepNote(note);

    expect(steps).toHaveLength(2);
    const s0Text = steps[0].segments.map((x) => x.text).join('');
    expect(s0Text).toContain('160°C');
    expect(s0Text).toContain('30p');
    expect(steps[0].segments.find((x) => x.kind === 'temp')!.text).toBe('160°C');
    expect(steps[0].segments.find((x) => x.kind === 'time')!.text).toBe('30p');

    const s1Text = steps[1].segments.map((x) => x.text).join('');
    expect(s1Text).toContain('1 lát phô mai');
    expect(s1Text).toContain('100g');
    expect(steps[1].segments.some((x) => x.kind === 'time' || x.kind === 'temp')).toBeFalsy();
  });

  it('chuỗi rỗng và chuỗi chỉ khoảng trắng → steps rỗng, tip null', () => {
    expect(parsePrepNote('')).toEqual({ steps: [], tip: null });
    expect(parsePrepNote('   ')).toEqual({ steps: [], tip: null });
  });

  it('snack 45 phút → 1 bước thời gian 45 phút', () => {
    const note = 'Ăn tại bàn làm việc trước khi tan ca 45 phút để đủ sức tập.';
    const { steps, tip } = parsePrepNote(note);

    expect(steps).toHaveLength(1);
    expect(tip).toBeNull();
    expect(steps[0].segments.find((x) => x.kind === 'time')!.text).toBe('45 phút');
  });
});
