import { createServerFn } from '@tanstack/react-start';
import { getRequestHeaders } from '@tanstack/react-start/server';
import { numberField, textField, textOrNullField } from './input.ts';
import { listTransfers, type TransferQuery } from './transfer-list.ts';
import { createTransfer, deleteTransfer, type TransferInput } from './transfers.ts';

export const fetchTransfers = createServerFn({ method: 'GET' })
  .validator((input: TransferQuery) => ({
    groupId: textField(input, 'groupId'),
    month: textField(input, 'month'),
    memberId: textOrNullField(input, 'memberId'),
    categoryId: textOrNullField(input, 'categoryId'),
    page: numberField(input, 'page'),
  }))
  .handler(({ data }) => listTransfers(getRequestHeaders(), data));

export const submitNewTransfer = createServerFn({ method: 'POST' })
  .validator((input: TransferInput) => ({
    groupId: textField(input, 'groupId'),
    transferId: textField(input, 'transferId'),
    categoryId: textField(input, 'categoryId'),
    giverId: textField(input, 'giverId'),
    receiverId: textField(input, 'receiverId'),
    amountCents: numberField(input, 'amountCents'),
    date: textField(input, 'date'),
  }))
  .handler(({ data }) => createTransfer(getRequestHeaders(), data));

export const submitTransferDeletion = createServerFn({ method: 'POST' })
  .validator((input: { groupId: string; transferId: string }) => ({
    groupId: textField(input, 'groupId'),
    transferId: textField(input, 'transferId'),
  }))
  .handler(({ data }) => deleteTransfer(getRequestHeaders(), data));
