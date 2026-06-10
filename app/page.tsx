'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@supabase/supabase-js'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

type Pago = {
  id_pago: string
  email: string
  nombre: string
  curso: string
  importe: number
  moneda: string
  estado: string
  fecha: string
}

const MONEDAS = ['COP', 'USD', 'EUR'] as const

function formatCurrency(importe: number, moneda: string) {
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: moneda,
    maximumFractionDigits: 0,
  }).format(importe)
}

export default function Dashboard() {
  const [pagos, setPagos] = useState<Pago[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [monedaFiltro, setMonedaFiltro] = useState<string>('TODAS')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    supabase
      .from('pagos')
      .select('*')
      .then(({ data, error }) => {
        if (error) setError(error.message)
        else if (data) setPagos(data)
      })
      .finally(() => setLoading(false))
  }, [])

  const completed = pagos.filter(p => p.estado === 'completed')
  const refunded = pagos.filter(p => p.estado === 'refunded')

  // Ingresos por moneda (sin conversión hardcodeada)
  const ingresosPorMoneda = MONEDAS.reduce<Record<string, number>>((acc, m) => {
    acc[m] = completed.filter(p => p.moneda === m).reduce((s, p) => s + p.importe, 0)
    return acc
  }, {})

  const monedasConDatos = MONEDAS.filter(m => ingresosPorMoneda[m] > 0)

  const pagosFiltrados = pagos
    .filter(p => monedaFiltro === 'TODAS' || p.moneda === monedaFiltro)
    .filter(p =>
      p.nombre.toLowerCase().includes(busqueda.toLowerCase()) ||
      p.curso.toLowerCase().includes(busqueda.toLowerCase()) ||
      p.id_pago.toLowerCase().includes(busqueda.toLowerCase())
    )

  // Ingresos por curso (agrupados por moneda)
  const datosPorCurso = completed.reduce<Record<string, Record<string, number>>>((acc, p) => {
    if (!acc[p.curso]) acc[p.curso] = {}
    acc[p.curso][p.moneda] = (acc[p.curso][p.moneda] ?? 0) + p.importe
    return acc
  }, {})

  const chartData = Object.entries(datosPorCurso).map(([curso, monedas]) => ({
    curso,
    ...monedas,
  }))

  const exportarCSV = () => {
    const headers = 'id_pago,email,nombre,curso,importe,moneda,estado,fecha'
    const rows = pagosFiltrados.map(p =>
      [p.id_pago, p.email, p.nombre, p.curso, p.importe, p.moneda, p.estado, p.fecha].join(',')
    )
    const blob = new Blob([[headers, ...rows].join('\n')], { type: 'text/csv' })
    const a = Object.assign(document.createElement('a'), {
      href: URL.createObjectURL(blob),
      download: 'pagos.csv',
    })
    a.click()
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950 text-white text-lg">
        Cargando...
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-950 text-white">
        <div className="bg-red-900/50 border border-red-700 rounded-xl p-6 max-w-md text-center">
          <p className="text-red-300 font-semibold mb-2">Error al conectar con Supabase</p>
          <p className="text-gray-400 text-sm">{error}</p>
        </div>
      </div>
    )
  }

  return (
    <main className="min-h-screen bg-gray-950 text-white p-6 max-w-7xl mx-auto">
      <h1 className="text-3xl font-bold mb-8 text-emerald-400">FormaPro Academy — Dashboard</h1>

      {/* Indicadores */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        {monedasConDatos.map(m => (
          <div key={m} className="bg-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-sm">Ingresos totales ({m})</p>
            <p className="text-2xl font-bold text-emerald-400">{formatCurrency(ingresosPorMoneda[m], m)}</p>
          </div>
        ))}
        {monedasConDatos.length === 0 && (
          <div className="bg-gray-800 rounded-xl p-4 col-span-2">
            <p className="text-gray-400 text-sm">Ingresos totales</p>
            <p className="text-2xl font-bold text-emerald-400">—</p>
          </div>
        )}
        <div className="bg-gray-800 rounded-xl p-4">
          <p className="text-gray-400 text-sm">Pagos completados</p>
          <p className="text-2xl font-bold">{completed.length}</p>
        </div>
        <div className="bg-gray-800 rounded-xl p-4">
          <p className="text-gray-400 text-sm">Reembolsos</p>
          <p className="text-2xl font-bold text-red-400">{refunded.length}</p>
        </div>
        <div className="bg-gray-800 rounded-xl p-4">
          <p className="text-gray-400 text-sm">Total pagos</p>
          <p className="text-2xl font-bold text-yellow-400">{pagos.length}</p>
        </div>
      </div>

      {/* Gráfico */}
      {chartData.length > 0 && (
        <div className="bg-gray-800 rounded-xl p-4 mb-8">
          <h2 className="text-lg font-semibold mb-4">Ingresos por curso</h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#374151" />
              <XAxis dataKey="curso" stroke="#9ca3af" tick={{ fontSize: 11 }} />
              <YAxis stroke="#9ca3af" tick={{ fontSize: 11 }} />
              <Tooltip
                contentStyle={{ backgroundColor: '#1f2937', border: 'none', borderRadius: 8 }}
                formatter={(value: number, name: string) => [formatCurrency(value, name), name]}
              />
              {monedasConDatos.map((m, i) => (
                <Bar
                  key={m}
                  dataKey={m}
                  fill={['#10b981', '#3b82f6', '#f59e0b'][i % 3]}
                  radius={[4, 4, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Filtros y exportar */}
      <div className="flex flex-wrap gap-3 mb-4">
        <input
          type="text"
          placeholder="Buscar por nombre, curso o ID..."
          value={busqueda}
          onChange={e => setBusqueda(e.target.value)}
          className="flex-1 min-w-48 bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white placeholder-gray-500 focus:outline-none focus:border-emerald-500"
        />
        <select
          value={monedaFiltro}
          onChange={e => setMonedaFiltro(e.target.value)}
          className="bg-gray-800 border border-gray-700 rounded-lg px-4 py-2 text-white focus:outline-none focus:border-emerald-500"
        >
          <option value="TODAS">Todas las monedas</option>
          {MONEDAS.map(m => <option key={m} value={m}>{m}</option>)}
        </select>
        <button
          onClick={exportarCSV}
          className="bg-emerald-600 hover:bg-emerald-500 px-4 py-2 rounded-lg font-medium transition"
        >
          Exportar CSV
        </button>
      </div>

      {/* Tabla */}
      <div className="bg-gray-800 rounded-xl overflow-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-700 text-gray-400 text-left">
              <th className="p-3">ID</th>
              <th className="p-3">Nombre</th>
              <th className="p-3">Curso</th>
              <th className="p-3">Importe</th>
              <th className="p-3">Estado</th>
              <th className="p-3">Fecha</th>
            </tr>
          </thead>
          <tbody>
            {pagosFiltrados.length === 0 ? (
              <tr>
                <td colSpan={6} className="p-6 text-center text-gray-500">
                  No se encontraron pagos
                </td>
              </tr>
            ) : (
              pagosFiltrados.map(p => (
                <tr key={p.id_pago} className="border-b border-gray-700 hover:bg-gray-700/50 transition">
                  <td className="p-3 text-gray-400 font-mono text-xs">{p.id_pago}</td>
                  <td className="p-3">{p.nombre}</td>
                  <td className="p-3">{p.curso}</td>
                  <td className="p-3 font-medium">{formatCurrency(p.importe, p.moneda)}</td>
                  <td className="p-3">
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                      p.estado === 'completed' ? 'bg-emerald-900 text-emerald-300' :
                      p.estado === 'refunded' ? 'bg-red-900 text-red-300' :
                      'bg-gray-700 text-gray-300'
                    }`}>
                      {p.estado}
                    </span>
                  </td>
                  <td className="p-3 text-gray-400">{new Date(p.fecha).toLocaleDateString('es-CO')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </main>
  )
}
