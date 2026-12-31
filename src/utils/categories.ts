import {
  BookOpen,
  Calculator,
  Code2,
  Cpu,
  FlaskConical,
  Globe,
  GraduationCap,
  Layers,
  type LucideIcon,
} from 'lucide-react';

export const SUGGESTED_CATEGORIES = [
  'Technology',
  'Science',
  'Mathematics',
  'General Knowledge',
  'Computer Science',
  'Algorithms',
] as const;

export function getCategoryIcon(category: string): LucideIcon {
  const key = category.trim().toLowerCase();
  if (key.includes('web') || key.includes('code') || key.includes('program') || key.includes('software')) {
    return Code2;
  }
  if (key.includes('tech') || key.includes('computer') || key.includes('cs') || key.includes('algo') || key.includes('data')) {
    return Cpu;
  }
  if (key.includes('sci') || key.includes('phys') || key.includes('chem') || key.includes('bio')) {
    return FlaskConical;
  }
  if (key.includes('math') || key.includes('stat') || key.includes('calc') || key.includes('algebra')) {
    return Calculator;
  }
  if (key.includes('general') || key.includes('world') || key.includes('geo') || key.includes('hist')) {
    return Globe;
  }
  if (key.includes('exam') || key.includes('mid') || key.includes('final')) {
    return GraduationCap;
  }
  if (key === 'all') {
    return Layers;
  }
  return BookOpen;
}
