import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import {
  addressFingerprint,
  emptyCustomerLocation,
  type CustomerLocation,
} from "@/domain/customerLocation";
import { AddressForm } from "@/components/address/AddressForm";
import { LocationProviderError } from "@/services/location/providers";

function ControlledAddressForm({
  initial = emptyCustomerLocation(),
  service,
  autoGeocode = false,
}: {
  initial?: CustomerLocation;
  service: {
    findByPostalCode: ReturnType<typeof vi.fn>;
    resolveAddress: ReturnType<typeof vi.fn>;
  };
  autoGeocode?: boolean;
}) {
  const [value, setValue] = useState(initial);
  return (
    <AddressForm
      value={value}
      onChange={setValue}
      service={service}
      autoGeocode={autoGeocode}
    />
  );
}

const postalResult = {
  address: {
    postalCode: "12245000",
    street: "Rua das Flores",
    neighborhood: "Jardim Aquarius",
    city: "São José dos Campos",
    state: "São Paulo",
    stateCode: "SP",
  },
  latitude: -23.22,
  longitude: -45.9,
  provider: "fake-postal",
};

describe("AddressForm", () => {
  it("só consulta automaticamente após oito dígitos e preenche o endereço", async () => {
    const service = {
      findByPostalCode: vi.fn().mockResolvedValue(postalResult),
      resolveAddress: vi.fn(),
    };
    render(<ControlledAddressForm service={service} />);

    const postalCode = screen.getByLabelText("CEP");
    fireEvent.change(postalCode, { target: { value: "12245-00" } });
    expect(service.findByPostalCode).not.toHaveBeenCalled();

    fireEvent.change(postalCode, { target: { value: "12245-000" } });
    await waitFor(() => expect(service.findByPostalCode).toHaveBeenCalledTimes(1));
    expect(await screen.findByDisplayValue("Rua das Flores")).toBeInTheDocument();
    expect(screen.getByDisplayValue("São José dos Campos")).toBeInTheDocument();
    expect(screen.getByText("Endereço localizado.")).toBeInTheDocument();
  });

  it("oferece preenchimento manual quando CEP não existe", async () => {
    const service = {
      findByPostalCode: vi
        .fn()
        .mockRejectedValue(new LocationProviderError("NOT_FOUND", "CEP não encontrado")),
      resolveAddress: vi.fn(),
    };
    render(<ControlledAddressForm service={service} />);

    fireEvent.change(screen.getByLabelText("CEP"), {
      target: { value: "99999-999" },
    });
    expect(await screen.findByText(/Não conseguimos localizar este CEP/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Preencher endereço manualmente" }));
    expect(screen.getByLabelText("Logradouro *")).toBeInTheDocument();
  });

  it("permite buscar novamente o mesmo CEP após uma consulta abortada", async () => {
    let call = 0;
    const service = {
      findByPostalCode: vi.fn(
        (_postalCode: string, signal?: AbortSignal) =>
          new Promise((resolve, reject) => {
            call += 1;
            if (call === 1) {
              signal?.addEventListener(
                "abort",
                () => reject(new DOMException("Aborted", "AbortError")),
                { once: true }
              );
              return;
            }
            resolve(postalResult);
          })
      ),
      resolveAddress: vi.fn(),
    };
    render(<ControlledAddressForm service={service} />);
    const postalCode = screen.getByLabelText("CEP");

    fireEvent.change(postalCode, { target: { value: "12245-000" } });
    await waitFor(() => expect(service.findByPostalCode).toHaveBeenCalledTimes(1));
    expect(
      screen.queryByRole("button", {
        name: "Não sei o CEP / Preencher manualmente",
      })
    ).not.toBeInTheDocument();

    fireEvent.change(postalCode, { target: { value: "12245-00" } });
    fireEvent.change(postalCode, { target: { value: "12245-000" } });
    await waitFor(() => expect(service.findByPostalCode).toHaveBeenCalledTimes(2));
    expect(await screen.findByText("Endereço localizado.")).toBeInTheDocument();
  });

  it("invalida coordenadas ao editar o número", () => {
    const address = {
      ...emptyCustomerLocation().address,
      postalCode: "01310200",
      street: "Avenida Paulista",
      number: "1578",
      neighborhood: "Bela Vista",
      city: "São Paulo",
      state: "São Paulo",
      stateCode: "SP",
    };
    const initial: CustomerLocation = {
      address,
      postalCodeCoordinates: null,
      geolocation: {
        latitude: -23.5614,
        longitude: -46.6559,
        status: "RESOLVED",
        precision: "EXACT_ADDRESS",
        geocodedAt: "2026-08-26T10:00:00.000Z",
        provider: "fake",
        addressFingerprint: addressFingerprint(address),
      },
    };
    const service = {
      findByPostalCode: vi.fn().mockResolvedValue(postalResult),
      resolveAddress: vi.fn(),
    };
    render(<ControlledAddressForm initial={initial} service={service} />);

    fireEvent.change(screen.getByLabelText("Número *"), { target: { value: "1600" } });
    expect(screen.getByText("Localização pendente")).toBeInTheDocument();
  });
});
