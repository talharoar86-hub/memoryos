'use client';

import { useRouter } from 'next/navigation';
import { StudioTemplate } from '@memoryos/api-client';

interface StudioTemplateCardProps {
  template: StudioTemplate;
  queryParams?: Record<string, string>;
}

export function StudioTemplateCard({ template, queryParams }: StudioTemplateCardProps) {
  const router = useRouter();
  const canvas = (template.templateDefinition as Record<string, any>)?.canvas || {};
  const background = canvas.background || 'linear-gradient(135deg, #3B1F38 0%, #5A2D52 100%)';
  const aspectRatio = canvas.width && canvas.height ? `${canvas.width} / ${canvas.height}` : '3 / 4';

  const qs = queryParams ? '?' + new URLSearchParams(queryParams).toString() : '';

  const priceDisplay = template.isPremium && template.price ? (
    <div className="studio-template-price">
      {template.discountPercent > 0 && (
        <>
          <span className="studio-template-price-original">${(template.price / 100).toFixed(2)}</span>
          <span className="studio-template-price-discount">{template.discountPercent}% OFF</span>
        </>
      )}
      <span className="studio-template-price-final">${((template.finalPrice || template.price) / 100).toFixed(2)}</span>
    </div>
  ) : null;

  return (
    <div className="studio-template-card-enhanced" onClick={() => router.push(`/studio/templates/${template.templateId}${qs}`)}>
      <div className="studio-template-preview" style={{ background, aspectRatio: `auto / ${aspectRatio}` }}>
        <div className="studio-template-badge studio-template-badge-free" style={{ display: template.isPremium ? 'none' : undefined }}>
          Free
        </div>
        <div className="studio-template-badge studio-template-badge-premium" style={{ display: template.isPremium ? undefined : 'none' }}>
          Premium
        </div>
        {template.isNew && <div className="studio-template-badge studio-template-badge-new">New</div>}
        {template.isPopular && <div className="studio-template-badge studio-template-badge-popular">Popular</div>}
        <div className="studio-template-preview-content">
          <span className="studio-template-preview-label">{template.category}</span>
          <span className="studio-template-preview-title">{template.name}</span>
        </div>
      </div>
      <div className="studio-template-info">
        <div className="studio-template-name">{template.name}</div>
        <div className="studio-template-meta">{template.type} · {template.category}</div>
        {priceDisplay}
      </div>
    </div>
  );
}
