import { zodResolver } from '@hookform/resolvers/zod'
import { Pencil, Plus } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'
import { BadgeAtivo } from '@/components/Badges'
import { Cabecalho } from '@/components/Cabecalho'
import { Campo } from '@/components/Campo'
import { ConfirmarExclusao } from '@/components/ConfirmarExclusao'
import { IconePerfil } from '@/components/IconePerfil'
import { LinhasCarregando } from '@/components/LinhasCarregando'
import { LinhaVazia } from '@/components/LinhaVazia'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useColecao } from '@/hooks/useColecao'
import { useUsuario } from '@/lib/contextoUsuario'
import { zTexto } from '@/lib/formulario'
import { PERFIS_PRIVILEGIADOS, type Usuario } from '@/types'

const esquema = z.object({
  nome: zTexto,
  email: z.email('e-mail inválido'),
  perfil: zTexto,
  ativo: z.boolean(),
})
type Valores = z.infer<typeof esquema>

// Usuários: todos podem ver; criar, editar e excluir só Administrador e Gerente.
export function Usuarios() {
  const { usuario: atual, privilegiado, sair, atualizarUsuarioAtual } = useUsuario()
  const { dados: usuarios, carregando, criar, atualizar, excluir } = useColecao('usuarios')
  const [editando, setEditando] = useState<Usuario | 'novo' | null>(null)

  // Perfis já usados, como sugestão no campo (o perfil é texto livre na API).
  const perfis = [...new Set([...PERFIS_PRIVILEGIADOS, ...usuarios.map((u) => u.perfil)])].sort()

  async function salvar(valores: Valores) {
    if (editando === 'novo') {
      await criar(valores)
      toast.success('Usuário criado')
    } else if (editando) {
      const atualizado = await atualizar(editando._id, valores)
      if (atualizado._id === atual._id) atualizarUsuarioAtual(atualizado)
      toast.success('Usuário atualizado')
    }
    setEditando(null)
  }

  async function remover(usuario: Usuario) {
    await excluir(usuario._id)
    toast.success('Usuário excluído')
    if (usuario._id === atual._id) sair()
  }

  return (
    <div className="space-y-4">
      <Cabecalho titulo="Usuários" descricao="Equipe com acesso ao sistema.">
        {privilegiado && (
          <Button onClick={() => setEditando('novo')}>
            <Plus />
            Novo usuário
          </Button>
        )}
      </Cabecalho>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Nome</TableHead>
            <TableHead>E-mail</TableHead>
            <TableHead>Perfil</TableHead>
            <TableHead>Ativo</TableHead>
            {privilegiado && <TableHead className="text-right">Ações</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {carregando ? (
            <LinhasCarregando colunas={privilegiado ? 5 : 4} />
          ) : usuarios.length === 0 ? (
            <LinhaVazia colunas={privilegiado ? 5 : 4} mensagem="Nenhum usuário cadastrado." />
          ) : (
            usuarios.map((usuario) => (
              <TableRow key={usuario._id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <IconePerfil perfil={usuario.perfil} className="size-8" />
                    <span className="font-medium">{usuario.nome}</span>
                  </div>
                </TableCell>
                <TableCell>{usuario.email}</TableCell>
                <TableCell>{usuario.perfil}</TableCell>
                <TableCell>
                  <BadgeAtivo ativo={usuario.ativo} />
                </TableCell>
                {privilegiado && (
                  <TableCell className="space-x-2 text-right">
                    <Button variant="outline" size="sm" onClick={() => setEditando(usuario)}>
                      <Pencil />
                      Editar
                    </Button>
                    <ConfirmarExclusao
                      descricao={`Excluir o usuário ${usuario.nome}?`}
                      aoConfirmar={() => remover(usuario)}
                    />
                  </TableCell>
                )}
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>

      <Dialog open={editando !== null} onOpenChange={(aberto) => !aberto && setEditando(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editando === 'novo' ? 'Novo usuário' : 'Editar usuário'}</DialogTitle>
          </DialogHeader>
          {editando !== null && (
            <FormularioUsuario
              inicial={editando === 'novo' ? undefined : editando}
              perfis={perfis}
              aoSalvar={salvar}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}

function FormularioUsuario({
  inicial,
  perfis,
  aoSalvar,
}: {
  inicial?: Usuario
  perfis: string[]
  aoSalvar: (valores: Valores) => Promise<void>
}) {
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Valores>({
    resolver: zodResolver(esquema),
    defaultValues: {
      nome: inicial?.nome ?? '',
      email: inicial?.email ?? '',
      perfil: inicial?.perfil ?? '',
      ativo: inicial?.ativo ?? true,
    },
  })

  return (
    <form
      onSubmit={handleSubmit((valores) =>
        aoSalvar(valores).catch(() => {
          // erro da API: o toast já apareceu e o formulário continua aberto
        }),
      )}
    >
      <FieldGroup>
        <Campo id="nome" rotulo="Nome" erro={errors.nome}>
          <Input id="nome" {...register('nome')} />
        </Campo>
        <Campo id="email" rotulo="E-mail" erro={errors.email}>
          <Input id="email" type="email" {...register('email')} />
        </Campo>
        <Campo id="perfil" rotulo="Perfil" erro={errors.perfil}>
          <Input id="perfil" list="perfis" {...register('perfil')} />
          <datalist id="perfis">
            {perfis.map((perfil) => (
              <option key={perfil} value={perfil} />
            ))}
          </datalist>
        </Campo>
        <Controller
          control={control}
          name="ativo"
          render={({ field }) => (
            <Field orientation="horizontal">
              <Checkbox id="ativo" checked={field.value} onCheckedChange={(marcado) => field.onChange(marcado === true)} />
              <FieldLabel htmlFor="ativo">Ativo</FieldLabel>
            </Field>
          )}
        />
        <DialogFooter>
          <Button type="submit" disabled={isSubmitting}>
            Salvar
          </Button>
        </DialogFooter>
      </FieldGroup>
    </form>
  )
}
