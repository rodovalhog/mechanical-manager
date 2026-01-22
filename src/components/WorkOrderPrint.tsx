import { forwardRef } from 'react'
import { MapPin, Phone, Mail, Wrench, Car, User, Calendar, FileText } from 'lucide-react'

export interface WorkOrderPrintProps {
    workOrder: any
    client: any
    vehicle: any
    settings: any
}

export const WorkOrderPrint = forwardRef<HTMLDivElement, WorkOrderPrintProps>(({ workOrder, client, vehicle, settings }, ref) => {
    if (!workOrder || !client || !vehicle) return null


    const formatDateTime = (dateString: string) => {
        if (!dateString) return ''
        return new Date(dateString).toLocaleDateString('pt-BR', {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        })
    }

    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0)
    }

    const workshopName = settings?.workshopName || 'Oficina Mecânica'
    const workshopDetails = settings?.workshopDetails || {}
    const osNumber = workOrder.id.slice(0, 8).toUpperCase()

    const getStatusInfo = (status: string) => {
        const statusMap: Record<string, { label: string; color: string; bg: string }> = {
            'DRAFT': { label: 'ORÇAMENTO', color: '#6B7280', bg: '#F3F4F6' },
            'CONFIRMED': { label: 'CONFIRMADO', color: '#1D4ED8', bg: '#DBEAFE' },
            'IN_PROGRESS': { label: 'EM ANDAMENTO', color: '#D97706', bg: '#FEF3C7' },
            'COMPLETED': { label: 'CONCLUÍDO', color: '#059669', bg: '#D1FAE5' },
            'CANCELED': { label: 'CANCELADO', color: '#DC2626', bg: '#FEE2E2' },
        }
        return statusMap[status] || statusMap['DRAFT']
    }

    const statusInfo = getStatusInfo(workOrder.status)

    // Calculate items summary
    const servicesCount = workOrder.items?.filter((i: any) => i.type === 'SERVICE').length || 0
    const productsCount = workOrder.items?.filter((i: any) => i.type === 'PRODUCT').length || 0

    return (
        <div ref={ref} style={{
            width: '210mm',
            minHeight: '297mm',
            padding: '15mm',
            backgroundColor: '#ffffff',
            fontFamily: "'Segoe UI', 'Roboto', 'Helvetica Neue', Arial, sans-serif",
            color: '#1a1a1a',
            boxSizing: 'border-box',
        }}>
            {/* Header with Logo Area and Company Info */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                borderBottom: '3px solid #1a1a1a',
                paddingBottom: '20px',
                marginBottom: '25px',
            }}>
                {/* Left: Company Info */}
                <div style={{ flex: 1 }}>
                    <h1 style={{
                        fontSize: '20px',
                        fontWeight: 'bold',
                        margin: '0 0 8px 0',
                        color: '#1a1a1a',
                        letterSpacing: '1px',
                    }}>{workshopName}</h1>
                    <div style={{ fontSize: '10px', color: '#4a4a4a', lineHeight: '1.6' }}>
                        {workshopDetails.document && (
                            <p style={{ margin: '2px 0' }}>CNPJ/CPF: {workshopDetails.document}</p>
                        )}
                        {workshopDetails.address && (
                            <p style={{ margin: '2px 0', display: 'flex', alignItems: 'center', gap: '4px' }}>
                                <MapPin size={12} />
                                {workshopDetails.address.street}, {workshopDetails.address.number}
                                {workshopDetails.address.neighborhood ? ` - ${workshopDetails.address.neighborhood}` : ''}
                                {workshopDetails.address.city ? ` - ${workshopDetails.address.city}` : ''}
                                {workshopDetails.address.state ? `/${workshopDetails.address.state}` : ''}
                            </p>
                        )}
                        <div style={{ display: 'flex', gap: '20px', marginTop: '4px' }}>
                            {workshopDetails.phone && (
                                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Phone size={12} /> {workshopDetails.phone}
                                </span>
                            )}
                            {workshopDetails.email && (
                                <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                                    <Mail size={12} /> {workshopDetails.email}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Right: OS Number and Status */}
                <div style={{ textAlign: 'right' }}>
                    <div style={{
                        backgroundColor: '#1a1a1a',
                        color: '#ffffff',
                        padding: '12px 20px',
                        borderRadius: '8px',
                        marginBottom: '10px',
                    }}>
                        <p style={{ fontSize: '9px', margin: '0', opacity: 0.8 }}>ORDEM DE SERVIÇO</p>
                        <p style={{ fontSize: '18px', fontWeight: 'bold', margin: '4px 0 0 0', letterSpacing: '2px' }}>
                            #{osNumber}
                        </p>
                    </div>
                    <div style={{
                        backgroundColor: statusInfo.bg,
                        color: statusInfo.color,
                        padding: '6px 14px',
                        borderRadius: '20px',
                        fontSize: '9px',
                        fontWeight: 'bold',
                        display: 'inline-block',
                    }}>
                        {statusInfo.label}
                    </div>
                </div>
            </div>

            {/* Date Info */}
            <div style={{
                display: 'flex',
                gap: '30px',
                marginBottom: '20px',
                fontSize: '10px',
                color: '#4a4a4a',
            }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Calendar size={14} />
                    <strong>Data de Abertura:</strong> {formatDateTime(workOrder.created_at)}
                </span>
                {workOrder.updated_at && workOrder.updated_at !== workOrder.created_at && (
                    <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <Calendar size={14} />
                        <strong>Última Atualização:</strong> {formatDateTime(workOrder.updated_at)}
                    </span>
                )}
            </div>

            {/* Client & Vehicle Grid */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '20px',
                marginBottom: '25px',
            }}>
                {/* Client Card */}
                <div style={{
                    border: '1px solid #e0e0e0',
                    borderRadius: '10px',
                    padding: '16px',
                    backgroundColor: '#fafafa',
                }}>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '14px',
                        paddingBottom: '10px',
                        borderBottom: '2px solid #3b82f6',
                    }}>
                        <User size={18} color="#3b82f6" />
                        <h3 style={{ margin: 0, fontSize: '12px', fontWeight: 'bold', color: '#3b82f6', textTransform: 'uppercase' }}>
                            Dados do Cliente
                        </h3>
                    </div>
                    <div style={{ fontSize: '11px', lineHeight: '1.8' }}>
                        <p style={{ margin: '0' }}><strong>Nome:</strong> {client.name}</p>
                        {client.cpf && <p style={{ margin: '0' }}><strong>CPF:</strong> {client.cpf}</p>}
                        {client.phone && <p style={{ margin: '0' }}><strong>Telefone:</strong> {client.phone}</p>}
                        {client.email && <p style={{ margin: '0' }}><strong>E-mail:</strong> {client.email}</p>}
                    </div>
                </div>

                {/* Vehicle Card */}
                <div style={{
                    border: '1px solid #e0e0e0',
                    borderRadius: '10px',
                    padding: '16px',
                    backgroundColor: '#fafafa',
                }}>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '14px',
                        paddingBottom: '10px',
                        borderBottom: '2px solid #059669',
                    }}>
                        <Car size={18} color="#059669" />
                        <h3 style={{ margin: 0, fontSize: '12px', fontWeight: 'bold', color: '#059669', textTransform: 'uppercase' }}>
                            Dados do Veículo
                        </h3>
                    </div>
                    <div style={{ fontSize: '11px', lineHeight: '1.8' }}>
                        <p style={{ margin: '0' }}><strong>Veículo:</strong> {vehicle.brand} {vehicle.model}</p>
                        <p style={{ margin: '0' }}><strong>Placa:</strong> <span style={{ fontWeight: 'bold', fontSize: '15px' }}>{vehicle.plate}</span></p>
                        {vehicle.year && <p style={{ margin: '0' }}><strong>Ano:</strong> {vehicle.year}</p>}
                        {vehicle.km && <p style={{ margin: '0' }}><strong>Quilometragem:</strong> {Number(vehicle.km).toLocaleString('pt-BR')} km</p>}
                        {vehicle.color && <p style={{ margin: '0' }}><strong>Cor:</strong> {vehicle.color}</p>}
                    </div>
                </div>
            </div>

            {/* Description / Diagnosis */}
            {workOrder.description && (
                <div style={{
                    marginBottom: '25px',
                    padding: '16px',
                    backgroundColor: '#f0f9ff',
                    border: '1px solid #bae6fd',
                    borderRadius: '10px',
                }}>
                    <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        marginBottom: '10px',
                    }}>
                        <FileText size={16} color="#0369a1" />
                        <h3 style={{ margin: 0, fontSize: '11px', fontWeight: 'bold', color: '#0369a1', textTransform: 'uppercase' }}>
                            Descrição / Diagnóstico
                        </h3>
                    </div>
                    <p style={{ margin: 0, fontSize: '11px', lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>{workOrder.description}</p>
                </div>
            )}

            {/* Items Table */}
            <div style={{ marginBottom: '25px' }}>
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    marginBottom: '15px',
                }}>
                    <Wrench size={16} color="#1a1a1a" />
                    <h3 style={{ margin: 0, fontSize: '12px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                        Serviços e Peças
                    </h3>
                    {(servicesCount > 0 || productsCount > 0) && (
                        <span style={{ fontSize: '10px', color: '#6b7280', marginLeft: '10px' }}>
                            ({servicesCount} serviço{servicesCount !== 1 ? 's' : ''}, {productsCount} peça{productsCount !== 1 ? 's' : ''})
                        </span>
                    )}
                </div>

                <table style={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: '11px',
                }}>
                    <thead>
                        <tr style={{ backgroundColor: '#1a1a1a', color: '#ffffff' }}>
                            <th style={{ textAlign: 'left', padding: '12px 10px', fontWeight: '600' }}>Descrição</th>
                            <th style={{ textAlign: 'center', padding: '12px 10px', fontWeight: '600', width: '80px' }}>Tipo</th>
                            <th style={{ textAlign: 'center', padding: '12px 10px', fontWeight: '600', width: '60px' }}>Qtd</th>
                            <th style={{ textAlign: 'right', padding: '12px 10px', fontWeight: '600', width: '100px' }}>Valor Unit.</th>
                            <th style={{ textAlign: 'right', padding: '12px 10px', fontWeight: '600', width: '110px' }}>Subtotal</th>
                        </tr>
                    </thead>
                    <tbody>
                        {workOrder.items && workOrder.items.length > 0 ? (
                            workOrder.items.map((item: any, index: number) => (
                                <tr key={index} style={{
                                    backgroundColor: index % 2 === 0 ? '#ffffff' : '#f9fafb',
                                    borderBottom: '1px solid #e5e7eb',
                                }}>
                                    <td style={{ padding: '12px 10px' }}>
                                        <span style={{ fontWeight: '500' }}>{item.name}</span>
                                    </td>
                                    <td style={{ padding: '12px 10px', textAlign: 'center' }}>
                                        <span style={{
                                            backgroundColor: item.type === 'SERVICE' ? '#dbeafe' : '#fef3c7',
                                            color: item.type === 'SERVICE' ? '#1d4ed8' : '#d97706',
                                            padding: '3px 8px',
                                            borderRadius: '12px',
                                            fontSize: '9px',
                                            fontWeight: '500',
                                        }}>
                                            {item.type === 'SERVICE' ? 'Serviço' : 'Peça'}
                                        </span>
                                    </td>
                                    <td style={{ padding: '12px 10px', textAlign: 'center' }}>{item.quantity}</td>
                                    <td style={{ padding: '12px 10px', textAlign: 'right' }}>{formatCurrency(item.price)}</td>
                                    <td style={{ padding: '12px 10px', textAlign: 'right', fontWeight: '500' }}>{formatCurrency(item.total)}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={5} style={{ padding: '20px', textAlign: 'center', color: '#6b7280', fontStyle: 'italic' }}>
                                    Nenhum item detalhado. Valor total definido manualmente.
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>

                {/* Total */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    marginTop: '15px',
                }}>
                    <div style={{
                        backgroundColor: '#1a1a1a',
                        color: '#ffffff',
                        padding: '15px 30px',
                        borderRadius: '8px',
                        textAlign: 'right',
                    }}>
                        <p style={{ margin: '0', fontSize: '10px', opacity: 0.8 }}>VALOR TOTAL</p>
                        <p style={{ margin: '5px 0 0 0', fontSize: '18px', fontWeight: 'bold' }}>{formatCurrency(workOrder.total)}</p>
                    </div>
                </div>
            </div>

            {/* Terms / Notes */}
            <div style={{
                marginBottom: '40px',
                padding: '12px 16px',
                backgroundColor: '#fef3c7',
                border: '1px solid #fcd34d',
                borderRadius: '8px',
                fontSize: '9px',
                color: '#92400e',
            }}>
                <p style={{ margin: '0 0 4px 0' }}><strong>⚠️ Observações Importantes:</strong></p>
                <p style={{ margin: '2px 0' }}>• Garantia de serviços: 90 dias conforme código de defesa do consumidor.</p>
                <p style={{ margin: '2px 0' }}>• Garantia de peças: Conforme especificação do fabricante.</p>
                <p style={{ margin: '2px 0' }}>• Pagamento: À vista ou parcelado conforme condições acordadas.</p>
            </div>

            {/* Signatures */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '60px',
                marginTop: '50px',
            }}>
                <div style={{ textAlign: 'center' }}>
                    <div style={{
                        borderBottom: '2px solid #1a1a1a',
                        marginBottom: '8px',
                        height: '40px',
                    }}></div>
                    <p style={{ margin: 0, fontSize: '10px', fontWeight: '600', color: '#4a4a4a' }}>
                        Assinatura da Oficina
                    </p>
                    <p style={{ margin: '4px 0 0 0', fontSize: '9px', color: '#6b7280' }}>{workshopName}</p>
                </div>
                <div style={{ textAlign: 'center' }}>
                    <div style={{
                        borderBottom: '2px solid #1a1a1a',
                        marginBottom: '8px',
                        height: '40px',
                    }}></div>
                    <p style={{ margin: 0, fontSize: '10px', fontWeight: '600', color: '#4a4a4a' }}>
                        Assinatura do Cliente
                    </p>
                    <p style={{ margin: '4px 0 0 0', fontSize: '9px', color: '#6b7280' }}>{client.name}</p>
                </div>
            </div>

            {/* Footer */}
            <div style={{
                textAlign: 'center',
                marginTop: '40px',
                paddingTop: '15px',
                borderTop: '1px solid #e0e0e0',
                fontSize: '8px',
                color: '#9ca3af',
            }}>
                <p style={{ margin: 0 }}>
                    Documento gerado em {new Date().toLocaleString('pt-BR')} • Sistema Mechanic Manager
                </p>
            </div>
        </div>
    )
})

WorkOrderPrint.displayName = 'WorkOrderPrint'
