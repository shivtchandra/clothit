// Product-level tag inference using deterministic rules
export interface InferredTags {
    fit: string[];
    fabric: string[];
    aesthetic: string[];
    gsm: number | null;
    confidence: {
        fit: number;
        fabric: number;
        aesthetic: number;
    };
}

export function inferProductTags(
    title: string,
    description: string
): InferredTags {
    const text = `${title} ${description}`.toLowerCase();

    const tags: InferredTags = {
        fit: [],
        fabric: [],
        aesthetic: [],
        gsm: null,
        confidence: {
            fit: 0,
            fabric: 0,
            aesthetic: 0
        }
    };

    // FIT DETECTION
    // Oversized
    const oversizedMatches = text.match(/oversized|relaxed|loose|baggy/g);
    if (oversizedMatches && oversizedMatches.length >= 1) {
        tags.fit.push('oversized');
        tags.confidence.fit = Math.min(oversizedMatches.length * 0.4, 1.0);
    }

    // Slim Fit
    const slimMatches = text.match(/slim[\s-]?fit|fitted|tapered/g);
    if (slimMatches && slimMatches.length >= 1) {
        tags.fit.push('slim-fit');
        tags.confidence.fit = Math.max(tags.confidence.fit, Math.min(slimMatches.length * 0.4, 1.0));
    }

    // Regular Fit
    const regularMatches = text.match(/regular[\s-]?fit|classic[\s-]?fit|standard[\s-]?fit/g);
    if (regularMatches && regularMatches.length >= 1) {
        tags.fit.push('regular');
        tags.confidence.fit = Math.max(tags.confidence.fit, Math.min(regularMatches.length * 0.4, 1.0));
    }

    // Boxy/Cropped
    if (/boxy|cropped|crop/.test(text)) {
        tags.fit.push('boxy');
        tags.confidence.fit = Math.max(tags.confidence.fit, 0.7);
    }

    // FABRIC DETECTION
    // Cotton
    const cottonMatches = text.match(/100%\s*cotton|pure\s*cotton|cotton\s*blend|cotton/g);
    if (cottonMatches && cottonMatches.length >= 1) {
        tags.fabric.push('cotton');
        tags.confidence.fabric = Math.min(cottonMatches.length * 0.3, 1.0);
    }

    // Denim
    if (/denim|jeans/.test(text)) {
        tags.fabric.push('denim');
        tags.confidence.fabric = Math.max(tags.confidence.fabric, 0.9);
    }

    // Polyester
    if (/polyester|poly/.test(text)) {
        tags.fabric.push('polyester');
        tags.confidence.fabric = Math.max(tags.confidence.fabric, 0.8);
    }

    // Blended
    if (/blend|blended|cotton\s*poly|poly\s*cotton/.test(text)) {
        tags.fabric.push('blended');
        tags.confidence.fabric = Math.max(tags.confidence.fabric, 0.7);
    }

    // Linen
    if (/linen/.test(text)) {
        tags.fabric.push('linen');
        tags.confidence.fabric = Math.max(tags.confidence.fabric, 0.9);
    }

    // Wool
    if (/wool|merino/.test(text)) {
        tags.fabric.push('wool');
        tags.confidence.fabric = Math.max(tags.confidence.fabric, 0.9);
    }

    // GSM EXTRACTION
    const gsmMatch = text.match(/(\d{3})\s*[-]?\s*gsm/);
    if (gsmMatch) {
        const gsm = parseInt(gsmMatch[1]);
        if (gsm >= 100 && gsm <= 400) {
            tags.gsm = gsm;
        }
    }

    // AESTHETIC KEYWORDS
    // Graphic
    const graphicMatches = text.match(/graphic|print|printed|screen[\s-]?print/g);
    if (graphicMatches && graphicMatches.length >= 1) {
        tags.aesthetic.push('graphic-heavy');
        tags.confidence.aesthetic = Math.min(graphicMatches.length * 0.3, 1.0);
    }

    // Minimal
    const minimalMatches = text.match(/minimal|minimalist|plain|solid|basic/g);
    if (minimalMatches && minimalMatches.length >= 1) {
        tags.aesthetic.push('minimal');
        tags.confidence.aesthetic = Math.max(tags.confidence.aesthetic, Math.min(minimalMatches.length * 0.3, 1.0));
    }

    // Limited Drop
    if (/limited|drop|exclusive|rare|sold[\s-]?out/.test(text)) {
        tags.aesthetic.push('limited-drop');
        tags.confidence.aesthetic = Math.max(tags.confidence.aesthetic, 0.6);
    }

    // Vintage/Retro
    if (/vintage|retro|throwback|90s|80s/.test(text)) {
        tags.aesthetic.push('vintage');
        tags.confidence.aesthetic = Math.max(tags.confidence.aesthetic, 0.8);
    }

    // Streetwear
    if (/streetwear|urban|street[\s-]?style/.test(text)) {
        tags.aesthetic.push('streetwear');
        tags.confidence.aesthetic = Math.max(tags.confidence.aesthetic, 0.7);
    }

    // CONFIDENCE THRESHOLD: Only keep tags with >0.6 confidence
    if (tags.confidence.fit < 0.6) tags.fit = [];
    if (tags.confidence.fabric < 0.6) tags.fabric = [];
    if (tags.confidence.aesthetic < 0.6) tags.aesthetic = [];

    return tags;
}

// Helper: Get GSM category
export function getGSMCategory(gsm: number | null): string | null {
    if (!gsm) return null;

    if (gsm < 180) return '< 180 GSM';
    if (gsm >= 180 && gsm < 200) return '180-200 GSM';
    if (gsm >= 200 && gsm < 220) return '200-220 GSM';
    if (gsm >= 220 && gsm < 240) return '220-240 GSM';
    if (gsm >= 240 && gsm < 260) return '240-260 GSM';
    if (gsm >= 260 && gsm < 280) return '260-280 GSM';
    if (gsm >= 280 && gsm < 300) return '280-300 GSM';
    if (gsm >= 300) return '300+ GSM';

    return null;
}

// Helper: Validate tags (no wrong tags better than wrong tags)
export function validateTags(tags: InferredTags): InferredTags {
    // Remove duplicates
    tags.fit = [...new Set(tags.fit)];
    tags.fabric = [...new Set(tags.fabric)];
    tags.aesthetic = [...new Set(tags.aesthetic)];

    // Remove conflicting fit tags (can't be both oversized and slim)
    if (tags.fit.includes('oversized') && tags.fit.includes('slim-fit')) {
        // Keep the one with higher confidence
        tags.fit = tags.fit.filter(t => t !== 'slim-fit');
    }

    // Remove conflicting aesthetic tags (can't be both graphic and minimal)
    if (tags.aesthetic.includes('graphic-heavy') && tags.aesthetic.includes('minimal')) {
        // Keep graphic-heavy (more specific)
        tags.aesthetic = tags.aesthetic.filter(t => t !== 'minimal');
    }

    return tags;
}
