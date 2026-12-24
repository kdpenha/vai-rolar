import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Download,
  Smartphone,
  ShieldCheck,
  Instagram,
  Apple,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import Header from '@/components/Header';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';

/*
 * Página "Baixar app" (rota /app).
 *
 * Oferece o APK Android do Vai Rolar? para instalação MANUAL (fora da Play
 * Store). O app nativo existe para destravar o compartilhamento de VÍDEO no
 * Instagram Stories (o Instagram compõe o vídeo original + o template, sem perder
 * qualidade) — ver funcionalidades.md → "Vídeo no resumo". O PWA web segue
 * funcionando para todo mundo; o iPhone continua pelo navegador (Caminho C) até
 * haver conta Apple Developer.
 *
 * O APK é servido como arquivo estático de public/downloads/vai-rolar.apk.
 * Ao publicar uma versão nova do APK, substitua esse arquivo e atualize
 * APK_VERSAO / APK_TAMANHO abaixo.
 */

// Caminho público do APK (arquivo em public/downloads/).
const APK_HREF = '/downloads/vai-rolar.apk';
// Rótulos exibidos (mantidos em sincronia com o APK publicado — ver comentário
// acima; versão = versionName do android/app/build.gradle).
const APK_VERSAO = '1.0';
const APK_TAMANHO = '4,9 MB';

// Passos de instalação do APK no Android (instalação de fonte desconhecida).
const PASSOS = [
  'Toque em "Baixar APK" aqui embaixo (pelo celular Android).',
  'Abra o arquivo baixado (na notificação de download ou no app Arquivos).',
  'O Android vai avisar sobre "fontes desconhecidas" — toque em Configurações e permita a instalação pelo navegador/gerenciador de arquivos.',
  'Volte e confirme a instalação. Abra o Vai Rolar? pela tela inicial.',
];

export default function BaixarApp() {
  const { signOut } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-background">
      <Header signOut={signOut} />

      <main className="mx-auto max-w-lg p-4 pb-24 md:pb-8">
        <Button variant="ghost" size="sm" className="mb-3 -ml-2" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1 h-4 w-4" /> Voltar
        </Button>

        <h1 className="mb-1 text-2xl font-bold">Baixar o app</h1>
        <p className="mb-6 text-sm text-muted-foreground">
          O app Android do Vai Rolar?. Ele libera o compartilhamento de{' '}
          <strong className="text-foreground">vídeo</strong> no Instagram Stories com o
          template por cima, sem perder qualidade. O site continua funcionando normal
          no navegador.
        </p>

        {/* Card principal de download (Android) */}
        <Card className="mb-5 border-primary/20">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Smartphone className="h-5 w-5 text-primary" />
              App Android (APK)
            </CardTitle>
            <CardDescription>
              Versão {APK_VERSAO} • {APK_TAMANHO} • instalação manual (fora da Play Store)
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Button asChild size="lg" className="w-full gap-2">
              {/* download: sugere salvar o arquivo em vez de navegar até ele. */}
              <a href={APK_HREF} download="vai-rolar.apk">
                <Download className="h-5 w-5" />
                Baixar APK
              </a>
            </Button>

            {/* Passo a passo da instalação */}
            <ol className="space-y-3 pt-1 text-sm text-foreground">
              {PASSOS.map((texto, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary/40 bg-primary/15 font-semibold text-primary">
                    {i + 1}
                  </span>
                  <span>{texto}</span>
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>

        {/* Dica: a feature de vídeo precisa do Instagram instalado */}
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-border bg-card/50 p-4 text-sm">
          <Instagram className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-muted-foreground">
            Para mandar o vídeo direto pro Stories, tenha o{' '}
            <strong className="text-foreground">Instagram instalado</strong> no mesmo
            aparelho. Se ele não estiver, o app baixa o template e o vídeo para você
            postar na mão.
          </p>
        </div>

        {/* Aviso de segurança / confiança */}
        <div className="mb-4 flex items-start gap-3 rounded-xl border border-border bg-card/50 p-4 text-sm">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <p className="text-muted-foreground">
            O APK é assinado e distribuído pelo próprio desenvolvedor do Vai Rolar?.
            Como não vem da Play Store, o Android pede sua permissão explícita para
            instalar — é esperado.
          </p>
        </div>

        {/* iPhone: ainda não há app nativo */}
        <div className="flex items-start gap-3 rounded-xl border border-border bg-card/50 p-4 text-sm">
          <Apple className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
          <p className="text-muted-foreground">
            No <strong className="text-foreground">iPhone</strong> ainda não há app para
            instalar — use o site pelo navegador (dá para "Adicionar à Tela de Início"
            pelo Safari). O compartilhamento de vídeo baixa o template + o vídeo para
            você sobrepor no Stories.
          </p>
        </div>
      </main>
    </div>
  );
}
