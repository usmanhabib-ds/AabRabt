import {
  AlertTriangle,
  CircleOff,
  Droplet,
  Droplets,
  Pipette,
  Waves,
} from 'lucide-react';
import { ProblemType } from '../types';

interface ProblemIconProps {
  type: ProblemType;
  className?: string;
}

export function ProblemIcon({ type, className = 'w-5 h-5' }: ProblemIconProps) {
  switch (type) {
    case 'Nala':
      return <Waves className={className} aria-hidden="true" />;
    case 'Manhole':
      return <AlertTriangle className={className} aria-hidden="true" />;
    case 'Khara paani':
      return <Droplets className={className} aria-hidden="true" />;
    case 'Paani nahi':
      return <CircleOff className={className} aria-hidden="true" />;
    case 'Ganda paani':
      return <Droplet className={className} aria-hidden="true" />;
    case 'Leakage':
      return <Pipette className={className} aria-hidden="true" />;
  }
}
