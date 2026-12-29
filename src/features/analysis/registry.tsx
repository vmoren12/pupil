import {
  buildDataset,
  metricsFor,
  methodOf,
  type Dataset,
  type Metric,
} from '../../analysis/dataset';
import type { SessionBundle } from '../../domain/session';
import type { Case, Phase, SessionFilter, Subject } from '../../domain/types';
import type { ReactNode } from 'react';
import { AgreementFigure, ConfusionFigure } from './agreement';
import { BarsFigure, ContextFigure, SummaryFigure } from './descriptive';
import { BandsFigure, EffectsFigure, EvolutionFigure, expected, PhasesFigure } from './evolution';
import {
  abcData,
  behaviorKey,
  ContingencyFigure,
  FlowFigure,
  ProfileFigure,
  SpaceFigure,
} from './functional';
import { RatioFigure, RelationFigure, ShareFigure, SubjectsFigure } from './group';
import {
  ChainsFigure,
  MatrixFigure,
  parseSequenceKey,
  runSequence,
  StationaryFigure,
  type Shown,
} from './sequence';
import { parseMapKey } from './mapView';
import { DiagramFigure } from './transitions';

export interface CaseData {
  case: Case;
  bundles: SessionBundle[];
  subjects: Subject[];
  phases: Phase[];
}

export const datasetOf = (c: CaseData, filter: SessionFilter): Dataset =>
  buildDataset(c.case, c.bundles, c.subjects, c.phases, filter);

/**
 * Refà una figura a partir del seu identificador: així l'informe desa què s'ha triat, no els
 * resultats, i sempre surt amb les dades al dia. Null si les dades que feia servir ja no hi són.
 */
export function renderFigure(id: string, source: CaseData, filter: SessionFilter): ReactNode {
  const [kind = '', ...args] = id.split('|');
  const [first = '', second = '', third = ''] = args;
  const data = datasetOf(source, filter);
  if (data.bundles.length === 0) return null;
  const codeOf = (codeId: string) => data.codes.find((c) => c.id === codeId);

  if (kind === 'agreement' || kind === 'confusion') {
    const [a, b, tolerance, bin, offset] = first.split('~');
    const find = (sessionId?: string) => source.bundles.find((x) => x.session.id === sessionId);
    const [x, y] = [find(a), find(b)];
    if (!x || !y) return null;
    const options = {
      toleranceMs: Number(tolerance),
      binMs: Number(bin),
      offsetMs: Number(offset),
    };
    return kind === 'agreement' ? (
      <AgreementFigure a={x} b={y} options={options} expert />
    ) : (
      <ConfusionFigure a={x} b={y} options={options} />
    );
  }
  if (kind.startsWith('seq-')) {
    const options = parseSequenceKey(first);
    const table = runSequence(data, options);
    if (table.total === 0) return null;
    const props = { data, options, table };
    if (kind === 'seq-matrix') return <MatrixFigure {...props} shown={second as Shown} />;
    if (kind === 'seq-diagram')
      return <DiagramFigure {...props} view={parseMapKey(args.slice(1))} />;
    if (kind === 'seq-chains') return <ChainsFigure {...props} />;
    return <StationaryFigure {...props} />;
  }
  if (kind.startsWith('abc-')) {
    const abc = abcData(data);
    if (kind === 'abc-flow') return <FlowFigure abc={abc} />;
    const behavior = abc.behaviors.find((b) => behaviorKey(b.id) === first);
    if (!behavior) return null;
    if (kind === 'abc-profile') return <ProfileFigure abc={abc} behavior={behavior} />;
    if (kind === 'abc-space') return <SpaceFigure abc={abc} behavior={behavior} />;
    const term = kind === 'abc-antecedent' ? 'antecedent' : 'consequence';
    return <ContingencyFigure abc={abc} behavior={behavior} term={term} />;
  }
  switch (kind) {
    case 'summary':
      return <SummaryFigure data={data} expert={false} />;
    case 'bars':
      return <BarsFigure data={data} metric={first as Metric} />;
    case 'context':
      return <ContextFigure data={data} variableId={first} />;
    case 'group-share':
      return <ShareFigure data={data} codeIds={first.split('~')} />;
  }
  const code = codeOf(first);
  if (!code) return null;
  if (kind === 'bands') return <BandsFigure data={data} code={code} />;
  if (kind === 'group-subjects') return <SubjectsFigure data={data} code={code} />;
  if (kind === 'ratio' || kind === 'relation') {
    const other = codeOf(second);
    if (!other) return null;
    return kind === 'ratio' ? (
      <RatioFigure data={data} a={code} b={other} />
    ) : (
      <RelationFigure data={data} a={code} b={other} />
    );
  }
  const metric = metricsFor(methodOf(data), code).find((m) => m === second);
  if (!metric) return null;
  const direction = third === 'increase' || third === 'decrease' ? third : expected(code);
  const props = { data, code, metric, direction };
  if (kind === 'evolution') return <EvolutionFigure {...props} />;
  if (kind === 'phases') return <PhasesFigure {...props} />;
  if (kind === 'effects') return <EffectsFigure {...props} />;
  return null;
}
