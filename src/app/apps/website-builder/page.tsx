import type { Metadata } from 'next';
import WebsiteBuilderLauncher from './WebsiteBuilderLauncher';

export const metadata: Metadata = {
  title: 'Website Builder Pro',
  description:
    'Design multi-page responsive websites visually with a 12-column grid canvas, rich-text formatting, interactive widgets, SEO auditing, and clean static HTML/ZIP export.',
  keywords: [
    'website builder',
    'visual web studio',
    'static site exporter',
    'responsive layout editor',
  ],
};

export default function WebsiteBuilderPage() {
  return <WebsiteBuilderLauncher />;
}
