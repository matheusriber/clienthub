import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class MapErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Falha ao renderizar o mapa de clientes", error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-[480px] flex-col items-center justify-center gap-3 bg-secondary/20 px-6 text-center">
        <AlertTriangle className="text-warning" aria-hidden="true" />
        <div>
          <p className="font-semibold text-foreground">Não foi possível carregar o mapa.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Verifique sua conexão e tente novamente.
          </p>
        </div>
        <Button
          type="button"
          variant="secondary"
          onClick={() => this.setState({ hasError: false })}
        >
          <RotateCcw className="mr-2 h-4 w-4" />
          Tentar novamente
        </Button>
      </div>
    );
  }
}
