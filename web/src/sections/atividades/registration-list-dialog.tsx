'use client';

import { useDeferredValue, useEffect, useId, useRef, useState } from 'react';
import { ChevronDownIcon, PrinterIcon, SearchIcon } from 'lucide-react';
import { ListError, TableSkeleton } from '@/components/list/list-states';
import { RowActionsMenu, type RowAction } from '@/components/list/row-actions-menu';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { toast } from '@/components/ui/toast';
import { ApiError } from '@/lib/api';
import { formatDate, formatDateTime, formatDayMonth, formatPhone } from '@/lib/br';
import {
  useConfirmFromWaitlist,
  useRegistration,
  useRegistrationContact,
  useRegistrationList,
  useUndoConfirmation,
} from '@/queries/inscricoes';
import type { Activity } from '@/types/atividades';
import type { CadastroExistente, RegisteredPerson, SituacaoInscricao } from '@/types/inscricoes';
import type { RespostaInscricao } from '@/types/perguntas';
import { CANAL_LABEL } from '../participantes/format';
import { useDialogState } from '@/hooks/use-dialog-state';
import { paths } from '@/routes/paths';
import { ParticipantRecord } from '../participantes/participant-record';
import { CancelRegistrationDialog } from './cancel-registration-dialog';
import { UndoConfirmationDialog } from './undo-confirmation-dialog';
import { confirmationMessage, whatsappChatUrl } from './share-message';

/** Selo do cadastro que já existia antes da inscrição (RF22; D2 do checkpoint de 29/10). */
const CADASTRO_LABEL: Record<CadastroExistente, string> = {
  REAPROVEITADO: 'Cadastro já existente',
  CPF: 'Possível cadastro repetido (CPF)',
  EMAIL: 'Possível cadastro repetido (e-mail)',
};

const COLUMNS = 3;

const CAPTION: Record<SituacaoInscricao, string> = {
  CONFIRMADA: 'Pessoas com vaga confirmada, pela ordem de chegada.',
  LISTA_ESPERA: 'Pessoas na lista de espera, pela posição.',
  CANCELADA: 'Inscrições canceladas, que não ocupam vaga.',
};

function loadFailure(error: unknown): string {
  if (error instanceof ApiError && error.status === 403) {
    return 'Só a Gestão e o Núcleo Pedagógico veem os nomes dos inscritos.';
  }
  return 'Não foi possível carregar os inscritos. Tente de novo.';
}

function Authorizations({ person }: { person: RegisteredPerson }) {
  const kinds = [
    {
      name: 'comunicados',
      label: 'Comunicados',
      given: person.autorizaComunicados,
      revoked: person.comunicadosRevogacao,
    },
    {
      name: 'imagem',
      label: 'Imagem e voz',
      given: person.autorizaImagem,
      revoked: person.imagemRevogacao,
    },
  ];
  const current = kinds.filter((kind) => kind.given && !kind.revoked).map((kind) => kind.name);
  return [
    current.length > 0 ? `Autoriza ${current.join(' e ')}` : 'Sem autorizações',
    ...kinds.flatMap(({ label, given, revoked }) =>
      given && revoked
        ? [
            `${label}: revogada em ${formatDate(revoked.pedidoEm)} (${CANAL_LABEL[revoked.canal].toLowerCase()})`,
          ]
        : [],
    ),
  ].join(' · ');
}

export function answerText(answer: RespostaInscricao): string {
  const { valor } = answer;
  if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
  if (Array.isArray(valor)) return valor.join(', ');
  if (answer.tipo === 'DATA') return formatDate(valor);
  return valor;
}

/** Respostas às perguntas próprias, que abrem na linha da pessoa. */
function Answers({ person }: { person: RegisteredPerson }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const answers = person.respostas ?? [];
  if (answers.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen(!open)}
        className="-ml-2 flex min-h-12 items-center gap-1 self-start rounded-md px-2 text-sm font-medium text-primary hover:bg-muted"
      >
        <ChevronDownIcon
          aria-hidden="true"
          className={`size-4 transition-transform ${open ? 'rotate-180' : ''}`}
        />
        {open ? 'Esconder respostas' : `Ver respostas (${answers.length})`}
        <span className="sr-only"> de {person.nome}</span>
      </button>
      {open && (
        <dl id={id} className="flex flex-col gap-2 rounded-md bg-muted p-3 text-sm">
          {answers.map((answer) => (
            <div key={answer.perguntaId} className="flex flex-col gap-0.5">
              <dt className="text-muted-foreground">{answer.texto}</dt>
              <dd className="whitespace-pre-line">{answerText(answer)}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function PhoneLink({
  person,
  activity,
  onContact,
}: {
  person: RegisteredPerson;
  activity: { titulo: string; data: string } | null;
  onContact?: (person: RegisteredPerson) => void;
}) {
  const phone = formatPhone(person.telefone);
  // Anonimizada, a pessoa fica sem telefone: nada a mostrar nem a quem escrever.
  if (!phone) return null;
  if (!activity) return <span className="whitespace-nowrap">{phone}</span>;
  return (
    <a
      href={whatsappChatUrl(person.telefone, confirmationMessage(person.nome, activity))}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onContact && (() => onContact(person))}
      aria-label={`${phone}: confirmar a participação de ${person.nome} pelo WhatsApp (abre em nova aba)`}
      className="font-medium whitespace-nowrap text-primary underline-offset-4 hover:underline"
    >
      {phone}
    </a>
  );
}

function PeopleTable({
  situacao,
  people,
  activity,
  loading,
  actionsFor,
  onContact,
  showPosition = true,
}: {
  situacao: SituacaoInscricao;
  activity: { titulo: string; data: string } | null;
  people: RegisteredPerson[];
  loading: boolean;
  actionsFor?: (person: RegisteredPerson) => RowAction[];
  onContact?: (person: RegisteredPerson) => void;
  showPosition?: boolean;
}) {
  const waiting = situacao === 'LISTA_ESPERA' && showPosition;
  const contact = situacao === 'CANCELADA' ? undefined : onContact;
  return (
    <Table aria-busy={loading}>
      <TableCaption className="sr-only">
        {situacao === 'LISTA_ESPERA' && !waiting
          ? 'Pessoas aguardando confirmação, pela ordem de chegada.'
          : CAPTION[situacao]}
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead scope="col" className="px-4">
            {waiting ? 'Posição e pessoa' : 'Pessoa'}
          </TableHead>
          <TableHead scope="col" className="hidden w-40 md:table-cell">
            Telefone
          </TableHead>
          <TableHead scope="col" className="hidden w-44 md:table-cell">
            Inscrita em
          </TableHead>
          {actionsFor && (
            <TableHead scope="col" className="w-16 px-4">
              <span className="sr-only">Ações</span>
            </TableHead>
          )}
        </TableRow>
      </TableHeader>
      <TableBody>
        {loading ? (
          <TableSkeleton columns={actionsFor ? COLUMNS + 1 : COLUMNS} rows={2} />
        ) : (
          people.map((person) => (
            <TableRow key={person.id} data-inscricao={person.id}>
              <TableCell className="px-4 py-3 whitespace-normal">
                <div className="flex flex-col gap-1">
                  <span className="flex flex-wrap items-center gap-2 font-medium">
                    {waiting && `${person.posicaoEspera}º · `}
                    {person.nome}
                    {person.menor && <Badge variant="outline">Menor</Badge>}
                    {person.cadastroExistente && (
                      <Badge variant="secondary">{CADASTRO_LABEL[person.cadastroExistente]}</Badge>
                    )}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {person.idade} anos · <Authorizations person={person} />
                  </span>
                  {person.responsavelNome && (
                    <span className="text-sm text-muted-foreground">
                      Responsável: {person.responsavelNome}
                      {person.responsavelTelefone && (
                        <>
                          {' · '}
                          <span className="whitespace-nowrap">
                            {formatPhone(person.responsavelTelefone)}
                          </span>
                        </>
                      )}
                    </span>
                  )}
                  {person.cancelamento && (
                    <span className="text-sm text-muted-foreground">
                      Cancelada a pedido em {formatDate(person.cancelamento.pedidoEm)} ·{' '}
                      {CANAL_LABEL[person.cancelamento.canal]}
                    </span>
                  )}
                  {person.contatoEm && (
                    <span className="text-sm text-muted-foreground">
                      Contato em {formatDayMonth(person.contatoEm)}
                    </span>
                  )}
                  <span className="text-sm text-muted-foreground md:hidden">
                    {person.telefone && (
                      <>
                        <PhoneLink person={person} activity={activity} onContact={contact} />
                        {' · '}
                      </>
                    )}
                    {formatDateTime(person.inscritoEm)}
                  </span>
                  <Answers person={person} />
                </div>
              </TableCell>
              <TableCell className="hidden md:table-cell">
                <PhoneLink person={person} activity={activity} onContact={contact} />
              </TableCell>
              <TableCell className="hidden md:table-cell">
                {formatDateTime(person.inscritoEm)}
              </TableCell>
              {actionsFor && (
                <TableCell className="px-4 text-right">
                  <PersonActions person={person} actions={actionsFor(person)} />
                </TableCell>
              )}
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}

function PersonActions({ person, actions }: { person: RegisteredPerson; actions: RowAction[] }) {
  return actions.length > 0 ? (
    <RowActionsMenu label={`Ações de ${person.nome}`} actions={actions} />
  ) : null;
}

function rowActions(person: RegisteredPerson): HTMLElement | null {
  return document.querySelector<HTMLElement>(
    `[data-inscricao="${person.id}"] button[aria-label="Ações de ${person.nome}"]`,
  );
}

const FAILURE_BY_CODE: Record<string, string> = {
  NOT_IN_WAITLIST: 'Esta inscrição não está na lista de espera. Atualize a lista.',
  NO_VACANCY: 'Não há vaga livre. Aumente as vagas da inscrição para confirmar.',
  INSTRUMENT_INACTIVE: 'O projeto está inativo e não altera inscrições.',
  REGISTRATION_NOT_OPENED: 'A inscrição desta atividade ainda não foi aberta.',
};

function rowFailure(error: unknown, fallback: string): string {
  if (!(error instanceof ApiError)) return fallback;
  const known = FAILURE_BY_CODE[error.code];
  if (known) return known;
  if (error.status === 403) return 'O seu perfil não tem permissão para esta ação.';
  if (error.status === 404) return 'A inscrição não foi encontrada. Atualize a lista.';
  return fallback;
}

function confirmFailure(error: unknown): string {
  return rowFailure(error, 'Não foi possível confirmar a vaga. Tente de novo.');
}

function contactFailure(error: unknown): string {
  return rowFailure(error, 'Não foi possível registrar o contato. Tente de novo.');
}

/**
 * Inscritos da atividade, na aba da página da inscrição: vagas confirmadas, espera e canceladas,
 * com a confirmação da vaga e o cancelamento a pedido da pessoa.
 */
export function RegistrationPeople({
  activity,
  editable,
  opensRecord,
}: {
  activity: Activity;
  editable: boolean;
  opensRecord: boolean;
}) {
  return (
    <RegistrationList open activity={activity} editable={editable} opensRecord={opensRecord} />
  );
}

function RegistrationList({
  open,
  activity,
  editable,
  opensRecord,
}: {
  open: boolean;
  activity: Activity | null;
  editable: boolean;
  opensRecord: boolean;
}) {
  const [busca, setBusca] = useState('');
  const deferred = useDeferredValue(busca);
  const list = useRegistrationList(activity?.id, deferred, open);
  const registration = useRegistration(activity?.id, open && editable);
  const confirm = useConfirmFromWaitlist(activity?.id ?? '');
  const undo = useUndoConfirmation(activity?.id ?? '');
  const contact = useRegistrationContact(activity?.id ?? '');
  const [cancelling, setCancelling] = useState<RegisteredPerson | null>(null);
  const undoing = useDialogState<RegisteredPerson>();
  const record = useDialogState<string>();
  const moving = useRef<RegisteredPerson | null>(null);

  // Confirmada, a pessoa muda de seção e o botão de ações dela é outro; o foco vai junto, no centro
  // da tela, como no desfazer.
  useEffect(() => {
    const person = moving.current;
    const now = person && list.data?.inscricoes.find((item) => item.id === person.id);
    if (!now || now.situacao === person.situacao) return;
    moving.current = null;
    if (document.activeElement && document.activeElement !== document.body) return;
    const target = rowActions(person);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'center' });
  }, [list.data]);

  const teamConfirms = list.data?.confirmacaoPelaEquipe === true;
  const hasFreeVacancy = list.data ? list.data.confirmadas < list.data.vagas : false;
  // A regra vem da configuração da inscrição; enquanto ela carrega, a confirmação manual espera.
  const canManuallyConfirm =
    hasFreeVacancy && (teamConfirms || registration.data?.promocaoAutomatica === false);

  async function setContact(person: RegisteredPerson, feito: boolean) {
    try {
      await contact.mutateAsync({ inscricaoId: person.id, feito });
      if (!feito) toast.add({ type: 'success', title: `Contato de ${person.nome} limpo` });
    } catch (error) {
      toast.add({ type: 'error', title: contactFailure(error) });
    }
  }

  async function confirmVacancy(person: RegisteredPerson) {
    try {
      moving.current = person;
      await confirm.mutateAsync(person.id);
      toast.add({ type: 'success', title: `Vaga de ${person.nome} confirmada` });
    } catch (error) {
      moving.current = null;
      toast.add({ type: 'error', title: confirmFailure(error) });
    }
  }

  // A ficha abre mesmo com o instrumento inativo; confirmar e cancelar só com ele ativo.
  function actionsFor(person: RegisteredPerson): RowAction[] {
    const actions: RowAction[] = opensRecord
      ? [{ label: 'Ver ficha', onSelect: () => record.show(person.participanteId) }]
      : [];
    if (!editable || person.situacao === 'CANCELADA') return actions;
    if (person.situacao === 'LISTA_ESPERA' && (canManuallyConfirm || teamConfirms)) {
      actions.push({
        label: 'Confirmar vaga',
        disabled: confirm.isPending || !hasFreeVacancy,
        onSelect: () => void confirmVacancy(person),
      });
    }
    if (person.situacao === 'CONFIRMADA' && teamConfirms) {
      actions.push({ label: 'Desfazer confirmação', onSelect: () => undoing.show(person) });
    }
    actions.push(
      person.contatoEm
        ? {
            label: 'Limpar contato',
            disabled: contact.isPending,
            onSelect: () => void setContact(person, false),
          }
        : {
            label: 'Marcar contato feito',
            disabled: contact.isPending,
            onSelect: () => void setContact(person, true),
          },
    );
    actions.push({
      label: 'Cancelar inscrição',
      destructive: true,
      onSelect: () => setCancelling(person),
    });
    return actions;
  }

  const searching = deferred.trim() !== '';
  const people = list.data?.inscricoes ?? [];
  const of = (situacao: SituacaoInscricao) =>
    people.filter((person) => person.situacao === situacao);

  const summary = !list.data
    ? 'Vagas confirmadas e lista de espera, pela ordem de chegada.'
    : teamConfirms
      ? `Confirmadas ${list.data.confirmadas} de ${list.data.vagas} · Aguardando ${list.data.emEspera}`
      : `${list.data.confirmadas} de ${list.data.vagas} vagas confirmadas · ${list.data.emEspera} na lista de espera`;
  const content =
    list.error && !list.data ? (
      <ListError message={loadFailure(list.error)} />
    ) : (
      <div className="flex flex-col gap-4">
        {activity && (list.data?.confirmadas ?? 0) > 0 && (
          <a
            href={paths.dashboard.attendanceSheet(activity.projetoId, activity.id)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: 'outline', className: 'self-start' })}
          >
            <PrinterIcon data-icon="inline-start" />
            Imprimir folha de presença
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        )}
        <div className="relative">
          <SearchIcon
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            type="search"
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Nome, telefone ou e-mail"
            aria-label="Buscar inscrito por nome, telefone ou e-mail"
            className="pl-9"
          />
        </div>

        <section aria-labelledby="inscritos-confirmados" className="flex flex-col gap-2">
          <h3 id="inscritos-confirmados" className="text-sm font-medium">
            Vagas confirmadas ({list.data?.confirmadas ?? 0})
          </h3>
          {!list.isPending && of('CONFIRMADA').length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {searching ? 'Ninguém encontrado com vaga confirmada.' : 'Nenhuma vaga confirmada.'}
            </p>
          ) : (
            <PeopleTable
              situacao="CONFIRMADA"
              activity={activity}
              people={of('CONFIRMADA')}
              loading={list.isPending}
              actionsFor={actionsFor}
              onContact={editable ? (person) => void setContact(person, true) : undefined}
            />
          )}
        </section>

        {(list.data?.emEspera ?? 0) > 0 && (
          <section aria-labelledby="inscritos-espera" className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="inscritos-espera" className="text-sm font-medium">
                {`${teamConfirms ? 'Aguardando confirmação' : 'Lista de espera'} (${list.data?.emEspera})`}
              </h3>
              {canManuallyConfirm && (
                <Badge variant="outline" className="text-xs">
                  Vaga livre para confirmação
                </Badge>
              )}
            </div>
            {of('LISTA_ESPERA').length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {teamConfirms
                  ? 'Ninguém encontrado aguardando confirmação.'
                  : 'Ninguém encontrado na lista de espera.'}
              </p>
            ) : (
              <PeopleTable
                situacao="LISTA_ESPERA"
                activity={activity}
                people={of('LISTA_ESPERA')}
                loading={false}
                actionsFor={actionsFor}
                showPosition={!teamConfirms}
                onContact={editable ? (person) => void setContact(person, true) : undefined}
              />
            )}
          </section>
        )}

        {(list.data?.canceladas ?? 0) > 0 && (
          <section aria-labelledby="inscritos-canceladas" className="flex flex-col gap-2">
            <h3 id="inscritos-canceladas" className="text-sm font-medium">
              Canceladas ({list.data?.canceladas})
            </h3>
            {of('CANCELADA').length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Ninguém encontrado entre as canceladas.
              </p>
            ) : (
              <PeopleTable
                situacao="CANCELADA"
                activity={activity}
                people={of('CANCELADA')}
                loading={false}
                actionsFor={actionsFor}
              />
            )}
          </section>
        )}
      </div>
    );

  return (
    <>
      <section aria-labelledby="inscritos-heading" className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 id="inscritos-heading" className="text-lg font-semibold">
            Inscritos
          </h2>
          <p className="text-sm text-muted-foreground">{summary}</p>
        </div>
        {content}
      </section>

      <CancelRegistrationDialog
        activityId={activity?.id ?? ''}
        person={cancelling}
        vacancyGoesTo={
          (list.data?.emEspera ?? 0) === 0
            ? 'livre'
            : !teamConfirms && registration.data?.promocaoAutomatica
              ? 'espera'
              : 'escolha'
        }
        onClose={() => setCancelling(null)}
        onCancelled={(person) =>
          toast.add({ type: 'success', title: `Inscrição de ${person.nome} cancelada` })
        }
      />

      <UndoConfirmationDialog
        open={undoing.open}
        person={undoing.value}
        // Desfeita, a pessoa muda de seção e pode ir para fora da tela ou para baixo do aviso; o
        // diálogo devolve o foco sem rolar a página. No Esc, ela fica onde estava.
        finalFocus={() => {
          const person = undoing.value;
          const target = person && rowActions(person);
          const moved = list.data?.inscricoes.some(
            (item) => item.id === person?.id && item.situacao !== person.situacao,
          );
          if (moved) target?.scrollIntoView({ block: 'center' });
          return target ?? true;
        }}
        onConfirm={async (person) => {
          await undo.mutateAsync(person.id);
          undoing.close();
          toast.add({ type: 'success', title: `${person.nome} voltou a aguardar confirmação` });
        }}
        onClose={undoing.close}
      />

      {opensRecord && (
        <ParticipantRecord open={record.open} participantId={record.value} onClose={record.close} />
      )}
    </>
  );
}
