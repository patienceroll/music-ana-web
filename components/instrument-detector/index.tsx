// 乐器识别策略：
// 人声：均匀的Chroma分布 + 特定的MFCC模式 + 中等频谱质心
// 钢琴：宽广的Chroma分布 + 特定的MFCC + 宽频谱范围
// 吉他：特定的Chroma模式 + 中等频谱质心 + 中等频谱通量
// 贝斯：低频谱质心 + 低频谱滚降点 + 特定的低频Chroma
// 鼓组：高峰值能量 + 高零交叉率 + 高频谱通量
// 镲片：极高频谱滚降点 + 高零交叉率 + 特定的高频能量分布


import Vocal from "./vocal";
export default function InstrumentDetector(props: { file: File }) {
  const { file } = props;
  return <Vocal file={file} />;
}
