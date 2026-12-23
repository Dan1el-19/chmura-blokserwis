export const wizardStages = ['import', 'review', 'details', 'agent', 'preview'] as const;
export type WizardStage = (typeof wizardStages)[number] | 'summary';
export function isStage(value: string | null | undefined): value is WizardStage {
	return value === 'summary' || wizardStages.some((stage) => stage === value);
}
export interface WizardLocation { stage: WizardStage; editing: boolean }
export function readWizardLocation(url: { searchParams: { get(name: string): string | null } }, fallback: WizardStage = 'review'): WizardLocation {
	const requested = url.searchParams.get('step');
	const stage = isStage(requested) ? requested : fallback;
	return { stage, editing: url.searchParams.get('edit') === '1' && stage !== 'import' && stage !== 'summary' };
}
export function wizardHref(url: { href: string }, stage: WizardStage, editing = false): string {
	const next = new URL(url.href);
	next.searchParams.set('step', stage);
	if (editing && stage !== 'import' && stage !== 'summary') next.searchParams.set('edit', '1');
	else next.searchParams.delete('edit');
	return `${next.pathname}${next.search}${next.hash}`;
}

export const wizardLabels: Record<WizardStage, string> = {
 import: 'Import danych', review: 'Sprawdź dane', details: 'Dane wyceny', agent: 'Asystent AI', preview: 'Podgląd i zatwierdzenie', summary: 'Gotowa wycena'
};
// The server persists the five original workflow stages. Document details are
// a separate screen within review; explicit URLs retain that screen on reload.
export function persistedStage(stage: WizardStage): Exclude<WizardStage, 'details'> {
 return stage === 'details' ? 'review' : stage;
}
export function wizardStep(stage: WizardStage): number {
 return wizardStages.indexOf(stage === 'summary' ? 'preview' : stage);
}
