import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, ClipboardPaste, Copy, ImagePlus, Trash2 } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { t } from '../../i18n';
import { readChatAnswer, saveChatRecipe, type ExistingMatch } from '../../services/import';
import { canReadClipboardText, copyText, readClipboardText } from '../../services/clipboard';
import { takeSharedFiles, takeSharedText } from '../../services/shared-files';
import { Button, Page, PageHeader, TextArea, toast } from '../../ui';
import { cx } from '../../ui/cx';
import { CropTool, type CropToolHandle } from '../../ui/CropTool';
import { CameraButton } from './components/CameraButton';
import { DuplicateWarning } from './components/DuplicateWarning';
import { usePickedImages } from './components/ScreenshotPicker';

const T = t.import.chat;

/**
 * Recipe from an AI chat (decisions 223–225): the fixed prompt to copy, a field for the answer,
 * an optional recipe photo. The answer is read on the device, without the import service or AI.
 */
export default function ChatImportPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [answer, setAnswer] = useState('');
  const [promptOpen, setPromptOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);
  /** A finished recipe with this title exists (decision 196). */
  const [duplicate, setDuplicate] = useState<ExistingMatch>();
  const { images, setImages, addFiles } = usePickedImages();
  /** Cut-out of the picture; without it the whole picture is the recipe photo. */
  const [cutOut, setCutOut] = useState<Blob>();
  const [photoShared, setPhotoShared] = useState(false);
  const promptRef = useRef<HTMLPreElement>(null);
  const gallery = useRef<HTMLInputElement>(null);
  const crop = useRef<CropToolHandle>(null);
  const errorRef = useRef<HTMLParagraphElement>(null);
  const canPaste = canReadClipboardText();
  const picture = images[0];

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ block: 'center' });
  }, [error]);

  // text (and a picture) shared from a chat app, decision 225
  const sharedTaken = useRef(false);
  useEffect(() => {
    if (!params.has('shared') || sharedTaken.current) return;
    sharedTaken.current = true;
    const withPhoto = params.has('photo');
    setParams({}, { replace: true });
    const text = takeSharedText();
    if (text) setAnswer(text);
    if (withPhoto) {
      void takeSharedFiles().then((files) => {
        if (!files.length) return;
        choosePicture(files);
        setPhotoShared(true);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per share
  }, [params]);

  function choosePicture(files: FileList | File[] | null) {
    const first = Array.from(files ?? [])[0];
    if (!first) return;
    setImages([]);
    setCutOut(undefined);
    setPhotoShared(false);
    addFiles([first]);
  }

  function removePicture() {
    setImages([]);
    setCutOut(undefined);
    setPhotoShared(false);
  }

  async function copyPrompt() {
    if (await copyText(T.prompt)) {
      toast(T.copied);
      return;
    }
    // no clipboard access: open the prompt and select it, so it can be copied from the menu
    setPromptOpen(true);
    requestAnimationFrame(() => {
      const el = promptRef.current;
      const sel = window.getSelection();
      if (el && sel) sel.selectAllChildren(el);
    });
    toast(T.copyFailed, { tone: 'error' });
  }

  async function paste() {
    const r = await readClipboardText();
    if ('text' in r) {
      setAnswer(r.text);
      setError(undefined);
      setDuplicate(undefined);
    } else setError(r.error === 'empty' ? T.pasteEmpty : T.pasteFailed);
  }

  /** `overwrite`: the id the user chose to replace; otherwise the title is compared first (decision 196). */
  async function importAnswer(overwrite?: string) {
    if (!answer.trim()) return setError(T.empty);
    const reading = readChatAnswer(answer);
    if (reading.kind === 'none') return setError(T.noRecipe);
    setError(undefined);
    setDuplicate(undefined);
    setSaving(true);
    try {
      const result = await saveChatRecipe({
        recipe: reading.recipe,
        fromText: reading.kind === 'text',
        // a frame that was placed but not applied is taken over; without a cut-out the whole picture
        image: async () => (await crop.current?.applyPending()) ?? cutOut ?? picture?.file,
        ...(overwrite ? { replaceId: overwrite } : {}),
      });
      if (result.kind === 'duplicate') {
        setDuplicate(result.existing);
        setSaving(false);
        return;
      }
      navigate(`/recipes/${result.recipe.id}/edit?review=1`, { replace: true });
    } catch {
      setError(T.failed);
      setSaving(false);
    }
  }

  return (
    <Page>
      <PageHeader title={T.title} back="/import" />
      <div className="space-y-6">
        <p className="text-muted">{T.intro}</p>

        <section className="space-y-3 rounded-card bg-surface p-4" aria-labelledby="chat-prompt-title">
          <h2 id="chat-prompt-title" className="section-title">
            {T.promptTitle}
          </h2>
          <pre
            ref={promptRef}
            id="chat-prompt"
            data-testid="chat-prompt"
            className={cx('font-sans text-sm leading-relaxed whitespace-pre-wrap break-words', !promptOpen && 'line-clamp-3')}
          >
            {T.prompt}
          </pre>
          <div className="flex flex-wrap gap-2">
            <Button icon={Copy} onClick={() => void copyPrompt()}>
              {T.copy}
            </Button>
            <Button
              variant="ghost"
              icon={promptOpen ? ChevronUp : ChevronDown}
              aria-expanded={promptOpen}
              aria-controls="chat-prompt"
              onClick={() => setPromptOpen((o) => !o)}
            >
              {promptOpen ? T.promptHide : T.promptShow}
            </Button>
          </div>
        </section>

        {duplicate && (
          <DuplicateWarning
            title={duplicate.title}
            busy={saving}
            onOverwrite={() => void importAnswer(duplicate.id)}
            onDiscard={() => navigate('/import', { replace: true })}
          />
        )}

        <section className="space-y-3">
          {canPaste && (
            // with large text on a narrow phone "Zwischenablage" alone is wider than the screen (decision 247)
            <Button variant="secondary" icon={ClipboardPaste} className="hyphens-auto [overflow-wrap:anywhere]" onClick={() => void paste()}>
              {T.paste}
            </Button>
          )}
          <TextArea
            label={T.answerLabel}
            hint={T.answerHint}
            rows={8}
            value={answer}
            spellCheck={false}
            onChange={(e) => {
              setAnswer(e.target.value);
              setDuplicate(undefined);
            }}
          />
        </section>

        <section className="space-y-3" aria-labelledby="chat-photo-title">
          <div>
            <h2 id="chat-photo-title" className="section-title">
              {T.photoTitle}
            </h2>
            <p className="meta mt-1">{photoShared ? T.photoShared : T.photoHint}</p>
          </div>
          <input
            ref={gallery}
            type="file"
            accept="image/*"
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            data-testid="chat-photo-input"
            onChange={(e) => {
              choosePicture(e.target.files);
              e.target.value = '';
            }}
          />
          {picture ? (
            <>
              <CropTool
                ref={crop}
                images={images}
                value={cutOut}
                onChange={(blob) => setCutOut(blob)}
                labels={{ cropTitle: T.cropTitle, cropHint: T.cropHint, cropNone: T.cropNone }}
              />
              <Button variant="ghost" icon={Trash2} onClick={removePicture}>
                {T.photoRemove}
              </Button>
            </>
          ) : (
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" icon={ImagePlus} onClick={() => gallery.current?.click()}>
                {T.photoPick}
              </Button>
              <CameraButton onImages={choosePicture} />
            </div>
          )}
        </section>

        {error && (
          <p ref={errorRef} role="alert" tabIndex={-1} className="scroll-mt-24 rounded-control bg-danger-soft p-3 text-danger">
            {error}
          </p>
        )}
        <Button size="lg" block disabled={saving || !!duplicate} onClick={() => void importAnswer()}>
          {saving ? T.saving : T.submit}
        </Button>
      </div>
    </Page>
  );
}
